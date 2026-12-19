
import { WebSocket, Server } from 'mock-socket';
import PlanningPokerConnection from '../../src/PlanningPokerConnection'

describe('leave session', function () {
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

    test('leaveSessionSuccessCallback is called when leave session is succesful', done => {
        var sessionId = "938485";
        var userId = "7898";
        var responeMessage = "PP 1.0\nMessageType:LeaveSessionResponse\nSuccess:true\nSessionId:" + sessionId + "\nUserId:" + userId + "\n";

        //Mock item in cache before leaving
        const userCache = {
            id: userId,
            name: "",
            isHost: false,
            isObserver: false,
            token: "8392862"
        }
        localStorage.setItem(sessionId, JSON.stringify(userCache));

        mockServer.on('connection', socket => {
            socket.on('message', () => {
                socket.send(responeMessage);
            });
        });

        function callback(callbackSessionId, callbackUserId) {
            expect(callbackSessionId).toBe(sessionId);
            expect(callbackUserId).toBe(userId);
            done();
        }

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp.leaveSession(sessionId, userId, {
                    leaveSessionSuccessCallback: callback
                });
            }
        });
    });

    test('leaveSessionErrorCallback is called when leave session errors', done => {
        var sessionId = "938485";
        var userId = "7898";
        var responeMessage = "PP 1.0\nMessageType:LeaveSessionResponse\nSuccess:false\nSessionId:" + sessionId + "\nUserId:" + userId + "\n";

        mockServer.on('connection', socket => {
            socket.on('message', () => {
                socket.send(responeMessage);
            });
        });

        function callback(callbackSessionId, callbackUserId) {
            expect(callbackSessionId).toBe(sessionId);
            expect(callbackUserId).toBe(userId);
            done();
        }

        //Mock item in cache before leaving
        const userCache = {
            id: userId,
            name: "",
            isHost: false,
            isObserver: false,
            token: "8392862"
        }
        localStorage.setItem(sessionId, JSON.stringify(userCache));

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp.leaveSession(sessionId, userId, {
                    leaveSessionErrorCallback: callback
                });
            }
        });
    });

    test("user information is cleared from localsession when leave session is succesful", done => {
        var sessionId = "938485";
        var userId = "7898";
        var responeMessage = "PP 1.0\nMessageType:LeaveSessionResponse\nSuccess:true\nSessionId:" + sessionId + "\nUserId:" + userId + "\n";

        mockServer.on('connection', socket => {
            socket.on('message', message => {

                socket.send(responeMessage);
            });
        });

        //Mock item in cache before leaving
        const userCache = {
            id: userId,
            name: "",
            isHost: false,
            isObserver: false,
            token: "8392862"
        }
        localStorage.setItem(sessionId, JSON.stringify(userCache));

        function callback(callbackSessionId, callbackUserId) {
            pp.leaveSessionSuccessCallback = null;
            expect(callbackSessionId).toBe(sessionId);
            expect(callbackUserId).toBe(userId);
            expect(localStorage.getItem(sessionId)).toBeNull();
            done();
        }

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp.leaveSession(sessionId, userId, {
                    leaveSessionSuccessCallback: callback
                });
            }
        });
    });

    test("request message is correctly compiled", done => {
        var sessionId = "938485";
        var userId = "7898";
        var userToken = "09876162";

        var expectedRequestMessage = "PP 1.0\nMessageType:LeaveSessionMessage\nUserId:" + userId + "\nSessionId:" + sessionId + "\nToken:" + userToken;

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
                pp.leaveSession(sessionId, userId, {});
            }
        });
    });

    test("leaveSessionErrorCallback receives the server's error message", done => {
        var sessionId = "938485";
        var userId = "7898";
        localStorage.setItem(sessionId, JSON.stringify({ id: userId, name: "", isHost: false, isObserver: false, token: "t" }));
        mockServer.on('connection', socket => {
            socket.on('message', () => socket.send("PP 1.0\nMessageType:LeaveSessionResponse\nSuccess:false\nSessionId:" + sessionId + "\nUserId:" + userId + "\nErrorMessage:User is not in the session"));
        });

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => pp.leaveSession(sessionId, userId, {
                leaveSessionErrorCallback: (callbackSessionId, callbackUserId, errorMessage) => {
                    expect(callbackSessionId).toBe(sessionId);
                    expect(callbackUserId).toBe(userId);
                    expect(errorMessage).toBe("User is not in the session");
                    done();
                }
            })
        });
    });
});
