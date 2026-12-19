import { WebSocket, Server } from 'mock-socket';
import PlanningPokerConnection from '../../src/PlanningPokerConnection'

describe('session ended', function () {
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

    test("session ended callback is invoked when session is ended", done => {
        var sessionId = "938485";
        var responeMessage = "PP 1.0\nMessageType:SessionEndedMessage\nSessionId:" + sessionId;

        mockServer.on('connection', socket => {
            socket.on('message', message => {
                socket.send(responeMessage);
            });
        });

        //Mock item in cache before leaving
        const userCache = {
            id: 12345,
            name: "",
            isHost: false,
            isObserver: false,
            token: "8392862"
        }
        localStorage.setItem(sessionId, JSON.stringify(userCache));

        function callback(callbackSessionId) {
            expect(callbackSessionId).toBe(sessionId);

            done();
        }

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");

        pp.startConnection({
            sessionEndedCallback: callback,
            successCallback: () => {
                pp.createSession("john");
            }
        });
    });

    test("user information is cleared from localsession when session is ended", done => {
        var sessionId = "938485";
        var responeMessage = "PP 1.0\nMessageType:SessionEndedMessage\nSessionId:" + sessionId;

        mockServer.on('connection', socket => {
            socket.on('message', message => {
                socket.send(responeMessage);
            });
        });

        //Mock item in cache before leaving
        const userCache = {
            id: 12345,
            name: "",
            isHost: false,
            isObserver: false,
            token: "8392862"
        }
        localStorage.setItem(sessionId, JSON.stringify(userCache));

        var callbackCount = 0;

        function callback(callbackSessionId) {
            pp.sessionEndedCallback = null;
            callbackCount++;
            if(callbackCount > 1){
                return;
            }

            expect(localStorage.getItem(sessionId)).toBeNull();

            done();
        }

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");

        pp.startConnection({
            sessionEndedCallback: callback,
            successCallback: () => {
                pp.createSession("john");
            }
        });
    });
    function endSessionOnFirstMessage(sessionId) {
        mockServer.on('connection', socket => {
            socket.on('message', () => {
                socket.send("PP 1.0\nMessageType:SessionEndedMessage\nSessionId:" + sessionId);
            });
        });
        localStorage.setItem(sessionId, JSON.stringify({ id: 12345, name: "", isHost: false, isObserver: false, token: "8392862" }));
    }

    test("the socket is closed without calling closeCallback when the session ends", done => {
        endSessionOnFirstMessage("938485");
        const closeCallback = jest.fn();

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            closeCallback: closeCallback,
            sessionEndedCallback: () => {
                setTimeout(() => {
                    expect(pp._connection.readyState).toBe(WebSocket.CLOSED);
                    expect(closeCallback).not.toHaveBeenCalled();
                    done();
                }, 50);
            },
            successCallback: () => pp.createSession("john")
        });
    });

    test("no uncaught errors are thrown after the session ends", done => {
        endSessionOnFirstMessage("938485");
        const uncaught = [];
        const onError = event => {
            event.preventDefault();
            uncaught.push(event.error && event.error.message);
        };
        window.addEventListener('error', onError);

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            sessionEndedCallback: () => {
                // The old handler left a timer that threw 100ms later.
                setTimeout(() => {
                    window.removeEventListener('error', onError);
                    expect(uncaught).toEqual([]);
                    done();
                }, 250);
            },
            successCallback: () => pp.createSession("john")
        });
    });

    test("stored details are cleared and the socket closed even without a sessionEndedCallback", done => {
        var sessionId = "938485";
        endSessionOnFirstMessage(sessionId);

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp._connection.addEventListener('message', () => {
                    setTimeout(() => {
                        expect(localStorage.getItem(sessionId)).toBeNull();
                        expect(pp._connection.readyState).toBe(WebSocket.CLOSED);
                        done();
                    }, 50);
                });
                pp.createSession("john");
            }
        });
    });
});