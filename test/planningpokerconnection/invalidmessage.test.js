import { WebSocket, Server } from 'mock-socket';
import PlanningPokerConnection from '../../src/PlanningPokerConnection'

describe('invalid message', function () {
    global.WebSocket = WebSocket;

    const fakeServerUrl = 'ws://localhost:8080';
    const invalidMessage = "PP 1.0\nMessageType:InvalidMessage";
    let mockServer;

    beforeEach(() => {
        mockServer = new Server(fakeServerUrl);
        localStorage.clear();
        mockServer.on('connection', socket => {
            socket.on('message', () => socket.send(invalidMessage));
        });
    });

    afterEach(done => {
        mockServer.stop(done);
    });

    test('errorCallback gets an INVALID_MESSAGE error when the server rejects a message', done => {
        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            errorCallback: error => {
                expect(error).toBeInstanceOf(PlanningPokerConnection.PlanningPokerError);
                expect(error).toBeInstanceOf(Error);
                expect(error.code).toBe(PlanningPokerConnection.ErrorCodes.INVALID_MESSAGE);
                done();
            },
            successCallback: () => pp.createSession("John")
        });
    });

    test('an invalid message without errorCallback is ignored', done => {
        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            successCallback: () => {
                pp._connection.addEventListener('message', () => {
                    // The library's handler has run without throwing.
                    setTimeout(done, 0);
                });
                pp.createSession("John");
            }
        });
    });
});
