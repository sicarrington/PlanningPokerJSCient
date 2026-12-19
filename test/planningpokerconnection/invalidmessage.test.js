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

    test('invalidMessageCallback is called when the server rejects a message', done => {
        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            invalidMessageCallback: () => done(),
            successCallback: () => pp.createSession("John")
        });
    });

    test('errorCallback is not called for an invalid message', done => {
        const errorCallback = jest.fn();
        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            errorCallback: errorCallback,
            invalidMessageCallback: () => {
                expect(errorCallback).not.toHaveBeenCalled();
                done();
            },
            successCallback: () => pp.createSession("John")
        });
    });

    test('an invalid message without invalidMessageCallback is ignored', done => {
        const errorCallback = jest.fn();
        var pp = new PlanningPokerConnection(fakeServerUrl, "", "");
        pp.startConnection({
            errorCallback: errorCallback,
            successCallback: () => {
                pp._connection.addEventListener('message', () => {
                    // Let the library's handler run first, then check nothing else happened.
                    setTimeout(() => {
                        expect(errorCallback).not.toHaveBeenCalled();
                        done();
                    }, 0);
                });
                pp.createSession("John");
            }
        });
    });
});
