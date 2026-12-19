import { WebSocket, Server } from 'mock-socket';
import PlanningPokerConnection from '../../src/PlanningPokerConnection'

describe('new session response', function () {
    global.WebSocket = WebSocket;

    const fakeServerUrl = 'ws://localhost:8080';
    let mockServer;

    beforeEach(() => {
        mockServer = new Server(fakeServerUrl);
        localStorage.clear();
    });

    afterEach(done => {
        mockServer.stop(done);
    });

    function cacheUser(sessionId, userId) {
        localStorage.setItem(sessionId, JSON.stringify({
            id: userId, name: "Fred", isHost: false, isObserver: false, token: "93848575"
        }));
    }

    function respondWith(message) {
        mockServer.on('connection', socket => {
            socket.on('message', () => socket.send(message));
        });
    }

    test('subscribeSuccessCallback receives the session id', done => {
        var sessionId = "938485";
        var userId = "7898";
        cacheUser(sessionId, userId);
        respondWith("PP 1.0\nMessageType:SubscribeSessionResponse\nSuccess:true\nSessionId:" + sessionId);

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        // A successful subscribe also loads the session over REST; keep that pending here.
        jest.spyOn(pp.planningPokerService, 'getSessionDetails').mockReturnValue(new Promise(() => {}));
        pp.startConnection({
            successCallback: () => {
                pp.subscribeSession(sessionId, userId, {
                    subscribeSuccessCallback: callbackSessionId => {
                        expect(callbackSessionId).toBe(sessionId);
                        done();
                    }
                });
            }
        });
    });

    test('subscribeErrorCallback receives the session id and error message', done => {
        var sessionId = "938485";
        var userId = "7898";
        cacheUser(sessionId, userId);
        respondWith("PP 1.0\nMessageType:SubscribeSessionResponse\nSuccess:false\nSessionId:" + sessionId + "\nErrorMessage:User not found");

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp.subscribeSession(sessionId, userId, {
                    subscribeErrorCallback: (callbackSessionId, errorMessage) => {
                        expect(callbackSessionId).toBe(sessionId);
                        expect(errorMessage).toBe("User not found");
                        done();
                    }
                });
            }
        });
    });

    test('a successful subscribe loads the session over REST and calls sessionStaleCallback', done => {
        var sessionId = "938485";
        var userId = "7898";
        var session = {
            sessionId: sessionId,
            storyPointType: 2,
            participants: [{ id: userId, name: "Fred", isHost: false, isObserver: false, currentVote: 0 }]
        };
        cacheUser(sessionId, userId);
        respondWith("PP 1.0\nMessageType:SubscribeSessionResponse\nSuccess:true\nSessionId:" + sessionId);

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        const getSessionDetails = jest.spyOn(pp.planningPokerService, 'getSessionDetails').mockResolvedValue(session);
        pp.startConnection({
            sessionStaleCallback: received => {
                expect(getSessionDetails).toHaveBeenCalledWith(sessionId);
                expect(received).toEqual(session);
                done();
            },
            successCallback: () => {
                pp.subscribeSession(sessionId, userId, {});
            }
        });
    });

    test("request message is correctly compiled", done => {
        var sessionId = "938485";
        var userId = "7898";
        var userToken = "09876162";

        var expectedRequestMessage = "PP 1.0\nMessageType:SubscribeMessage\nUserId:" + userId + "\nSessionId:" + sessionId + "\nToken:" + userToken;

        mockServer.on('connection', socket => {
            socket.on('message', message => {
                expect(message).toEqual(expectedRequestMessage);
                done();
            });
        });

        //Mock item in cache before leaving
        const userCache = {
            id: userId,
            name: "",
            isHost: false,
            isObserver: false,
            token: userToken
        }
        localStorage.setItem(sessionId, JSON.stringify(userCache));

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp.subscribeSession(sessionId, userId, {});
            }
        });
    });
});