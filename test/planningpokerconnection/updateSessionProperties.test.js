import { WebSocket, Server } from 'mock-socket';
import PlanningPokerConnection from '../../src/PlanningPokerConnection'

describe('update session properties', function () {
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
        var userToken = "09876162";
        var storyPointType = 2;

        var expectedRequestMessage = "PP 1.0\nMessageType:UpdateSessionPropertiesMessage\nStoryPointType:" + storyPointType
            + "\nSessionId:" + sessionId + "\nUserId:" + userId + "\nToken:" + userToken;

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
                pp.updateSessionProperties(sessionId, userId, storyPointType);
            }
        });
    });
});