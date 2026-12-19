import { WebSocket, Server } from 'mock-socket';
import PlanningPokerConnection from '../../src/PlanningPokerConnection';
import { ErrorCodes, PlanningPokerError } from '../../src/PlanningPokerError';

// When the library loads the session over REST itself: after subscribing, and when a refresh has no session
// information. Also the public getSessionDetails.
describe('session lookup', function () {
    global.WebSocket = WebSocket;

    const fakeServerUrl = 'ws://localhost:8080';
    const sessionId = '938485';
    const userId = '7898';
    const session = {
        sessionId,
        storyPointType: 2,
        participants: [{ id: userId, name: 'Fred', isHost: false, isObserver: false, currentVote: 0 }]
    };
    const lookupFailure = new PlanningPokerError(ErrorCodes.SESSION_LOOKUP_FAILED, 'Session lookup failed with HTTP 500', { sessionId, status: 500 });
    let mockServer;

    beforeEach(() => {
        mockServer = new Server(fakeServerUrl);
        localStorage.clear();
        localStorage.setItem(sessionId, JSON.stringify({ id: userId, name: 'Fred', isHost: false, isObserver: false, token: 't' }));
    });

    afterEach(done => {
        mockServer.stop(done);
    });

    function serverReplies(message) {
        mockServer.on('connection', socket => {
            socket.on('message', () => socket.send(message));
        });
    }

    // Connects, makes the REST lookup return `lookupResult()`, and sends one message to trigger the reply.
    // A function, so a rejected promise is only created when the library asks for it (and handles it).
    function connect(lookupResult, callbacks) {
        const pp = new PlanningPokerConnection(fakeServerUrl, '', '');
        const lookup = jest.spyOn(pp.planningPokerService, 'getSessionDetails').mockImplementation(lookupResult);
        pp.startConnection({
            ...callbacks,
            successCallback: () => pp.subscribeSession(sessionId, userId, {})
        });
        return { pp, lookup };
    }

    describe.each([
        ['a refresh without session information', `PP 1.0\nMessageType:RefreshSession\nSuccess:true\nSessionId:${sessionId}\nSessionInformation:`],
        ['a successful subscribe', `PP 1.0\nMessageType:SubscribeSessionResponse\nSuccess:true\nSessionId:${sessionId}`]
    ])('after %s', (_, message) => {
        beforeEach(() => serverReplies(message));

        test('the session from the REST API is passed to sessionStaleCallback', done => {
            const { lookup } = connect(() => Promise.resolve(session), {
                sessionStaleCallback: received => {
                    expect(lookup).toHaveBeenCalledWith(sessionId);
                    expect(received).toEqual(session);
                    done();
                }
            });
        });

        test('a session that no longer exists (404) ends the session', done => {
            const { pp } = connect(() => Promise.resolve(null), {
                sessionStaleCallback: () => done(new Error('sessionStaleCallback should not be called')),
                sessionEndedCallback: endedSessionId => {
                    expect(endedSessionId).toBe(sessionId);
                    expect(localStorage.getItem(sessionId)).toBeNull();
                    setTimeout(() => {
                        expect(pp._connection.readyState).toBe(WebSocket.CLOSED);
                        done();
                    }, 50);
                }
            });
        });

        test('a failed lookup is reported to errorCallback as SESSION_LOOKUP_FAILED', done => {
            connect(() => Promise.reject(lookupFailure), {
                errorCallback: error => {
                    expect(error).toBe(lookupFailure);
                    done();
                }
            });
        });

        test('an unexpected lookup error is wrapped as SESSION_LOOKUP_FAILED', done => {
            const unexpected = new Error('boom');
            connect(() => Promise.reject(unexpected), {
                errorCallback: error => {
                    expect(error).toBeInstanceOf(PlanningPokerError);
                    expect(error).toMatchObject({ code: ErrorCodes.SESSION_LOOKUP_FAILED, sessionId, cause: unexpected });
                    done();
                }
            });
        });
    });

    describe('public getSessionDetails', () => {
        function withLookup(result) {
            const pp = new PlanningPokerConnection(fakeServerUrl, '', '');
            jest.spyOn(pp.planningPokerService, 'getSessionDetails').mockReturnValue(result);
            return pp;
        }

        test('calls resultsSuccessCallback with the session and returns the promise', async () => {
            const resultsSuccessCallback = jest.fn();

            await expect(withLookup(Promise.resolve(session)).getSessionDetails(sessionId, { resultsSuccessCallback })).resolves.toEqual(session);

            expect(resultsSuccessCallback).toHaveBeenCalledWith(session);
        });

        test('calls resultsSuccessCallback with null when the session does not exist', async () => {
            const resultsSuccessCallback = jest.fn();

            await withLookup(Promise.resolve(null)).getSessionDetails(sessionId, { resultsSuccessCallback });

            expect(resultsSuccessCallback).toHaveBeenCalledWith(null);
        });

        test('calls errorCallback when the lookup fails', async () => {
            const errorCallback = jest.fn();

            await withLookup(Promise.reject(lookupFailure)).getSessionDetails(sessionId, { errorCallback }).catch(() => {});

            expect(errorCallback).toHaveBeenCalledWith(lookupFailure);
        });

        test('works without callbacks', async () => {
            await expect(withLookup(Promise.resolve(session)).getSessionDetails(sessionId)).resolves.toEqual(session);
        });
    });
});
