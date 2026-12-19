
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

    test('createSessionSuccessCallback is called when new session is succesful', done => {

        var message = "MessageType:NewSessionResponse\nSuccess:true\nSessionId:12345\nUserId:7898\nToken:098765\n";

        mockServer.on('connection', socket => {
            socket.on('message', () => {
                socket.send(message);
            });
        });

        function callback(sessionId) {
            expect(sessionId).toBe("12345");
            done();
        }

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp.createSession("7898", {
                    createSessionSuccessCallback: callback
                });
            }
        });
    });

    

    test("user information is cached to localsession when session is succesful", done => {
        var message = "MessageType:NewSessionResponse\nSuccess:true\nSessionId:12345\nUserId:7898\nToken:098765\n";

        mockServer.on('connection', socket => {
            socket.on('message', () => {
                socket.send(message);
            });
        });

        const userCache = {
            id: "7898",
            name: "",
            isHost: true,
            isObserver: false,
            token: "098765"
        }

        function callback() {
            expect(localStorage.getItem("12345")).toEqual(JSON.stringify(userCache));
            done();
        }

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp.createSession("7898", {
                    createSessionSuccessCallback: callback
                });
            }
        });
    });

    test('createSessionErrorCallback is called when session creation errors', done => {
        var message = "MessageType:NewSessionResponse\nSuccess:false\n";

        mockServer.on('connection', socket => {
            socket.on('message', () => {
                socket.send(message);

            });
        });

        function callback() {
            done();
        }

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp.createSession("7898", {
                    createSessionErrorCallback: callback
                });
            }
        });
    });

    test("request message is correctly compiled", done => {
        var userName = "John";

        var expectedRequestMessage = "PP 1.0\nMessageType:NewSession\nUserName:" + userName;

        mockServer.on('connection', socket => {
            socket.on('message', message => {
                expect(message).toEqual(expectedRequestMessage);
                done();
            });
        });

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp.createSession(userName);
            }
        });
    });
});