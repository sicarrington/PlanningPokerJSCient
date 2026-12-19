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

    test('joinSessionSuccessCallback is called when join session is succesful', done => {
        var sessionId = "938485";
        var userName = "FatherChristmas";
        var isObserver = false;
        var responeMessage = "PP 1.0\nMessageType:JoinSessionResponse\nSuccess:true\nSessionId:" + sessionId + "\nUserId:7898\nToken:8392862\n";

        mockServer.on('connection', socket => {
            socket.on('message', () => {
                socket.send(responeMessage);
            });
        });

        function callback(sessionId) {
            expect(sessionId).toBe(sessionId);
            done();
        }

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp.joinSession(sessionId, userName, isObserver, {
                    joinSessionSuccessCallback: callback
                });
            }
        });
    });

    test("user information is cached to localsession when join session is succesful", done => {
        var sessionId = "938485";
        var userName = "FatherChristmas";
        var isObserver = false;
        var responeMessage = "PP 1.0\nMessageType:JoinSessionResponse\nSuccess:true\nSessionId:" + sessionId + "\nUserId:7898\nToken:8392862\n";

        mockServer.on('connection', socket => {
            socket.on('message', () => {
                socket.send(responeMessage);
            });
        });

        const userCache = {
            id: "7898",
            name: "",
            isHost: false,
            isObserver: false,
            token: "8392862"
        }

        function callback() {
            expect(localStorage.getItem(sessionId)).toEqual(JSON.stringify(userCache));
            done();
        }

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp.joinSession(sessionId, userName, isObserver, {
                    joinSessionSuccessCallback: callback
                });
            }
        });
    });

    test('joinSessionErrorCallback is called with the session id when join session errors', done => {
        var message = "PP 1.0\nMessageType:JoinSessionResponse\nSuccess:false\nSessionId:7898\n";

        mockServer.on('connection', socket => {
            socket.on('message', () => {
                socket.send(message);

            });
        });

        function callback(callbackSessionId) {
            expect(callbackSessionId).toBe("7898");
            done();
        }

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp.joinSession("7898", "Fred", true, {
                    joinSessionErrorCallback: callback
                });
            }
        });
    });

    test("request message is correctly compiled", done => {
        var sessionId = "938485";
        var userName = "John";
        var isObserver = true;

        var expectedRequestMessage = "PP 1.0\nMessageType:JoinSession\nUserName:" + userName + "\nSessionId:" + sessionId + "\nIsObserver:" + isObserver;

        mockServer.on('connection', socket => {
            socket.on('message', message => {
                expect(message).toEqual(expectedRequestMessage);
                done();
            });
        });

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp.joinSession(sessionId, userName, isObserver, {});
            }
        });
    });
});