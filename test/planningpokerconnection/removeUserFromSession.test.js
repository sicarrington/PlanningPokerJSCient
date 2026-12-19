import { WebSocket, Server } from 'mock-socket';
import PlanningPokerConnection from '../../src/PlanningPokerConnection'

describe('remove user from session', function () {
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

    test("request message is correctly compiled", done => {
        var sessionId = "938485";
        var userId = "7898";
        var userToRemoveId = "8385755";
        var userToken = "09876162";

        var expectedRequestMessage = "PP 1.0\nMessageType:RemoveUserFromSessionMessage\nSessionId:" + sessionId +
            "\nUserId:" + userId + "\nUserToRemoveId:" + userToRemoveId + "\nToken:" + userToken;

        mockServer.on('connection', socket => {
            socket.on('message', message => {
                expect(message).toEqual(expectedRequestMessage);
                done();
            });
        });

        //Mock item in cache before leaving
        const userCache = {
            id: userId,
            name: "john",
            isHost: true,
            isObserver: false,
            token: userToken
        }
        localStorage.setItem(sessionId, JSON.stringify(userCache));

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp.removeUserFromSession(sessionId, userId, userToRemoveId);
            }
        });
    });

    function hostRemovesUser(reply, callbacks) {
        var sessionId = "938485";
        localStorage.setItem(sessionId, JSON.stringify({ id: "7898", name: "Host", isHost: true, isObserver: false, token: "t" }));
        mockServer.on('connection', socket => {
            socket.on('message', () => socket.send(reply));
        });

        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => pp.removeUserFromSession(sessionId, "7898", "1234", callbacks)
        });
    }

    test("removeUserSuccessCallback receives the session id and removed user's id", done => {
        hostRemovesUser("PP 1.0\nMessageType:RemoveUserFromSessionResponse\nSuccess:true\nSessionId:938485\nUserToRemoveId:1234", {
            removeUserSuccessCallback: (sessionId, userToRemoveId) => {
                expect(sessionId).toBe("938485");
                expect(userToRemoveId).toBe("1234");
                done();
            }
        });
    });

    test("removeUserErrorCallback receives the server's error message", done => {
        hostRemovesUser("PP 1.0\nMessageType:RemoveUserFromSessionResponse\nSuccess:false\nSessionId:938485\nUserToRemoveId:1234\nErrorMessage:User is not in the session", {
            removeUserErrorCallback: (sessionId, userToRemoveId, errorMessage) => {
                expect(sessionId).toBe("938485");
                expect(userToRemoveId).toBe("1234");
                expect(errorMessage).toBe("User is not in the session");
                done();
            }
        });
    });
});
