// A minimal protocol client for the *other* users in a session.
// The library under test stores one user per session in localStorage, like one browser does,
// so other users in the same session are played by this raw client instead of a second library instance.
const EventLog = require('./eventLog');
const { webSocketUrl, timeoutMs } = require('./settings');

function format(fields) {
    return ['PP 1.0', ...Object.entries(fields).map(([key, value]) => `${key}:${value}`)].join('\n');
}

function parse(text) {
    const fields = {};
    for (const line of text.split('\n').slice(1)) {
        const separator = line.indexOf(':');
        if (separator > 0) {
            fields[line.slice(0, separator)] = line.slice(separator + 1).trim();
        }
    }
    return fields;
}

class RawClient {
    constructor(name) {
        this.log = new EventLog(name);
        this.user = null;
    }

    connect() {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error(`${this.log.name}: connect timed out`)), timeoutMs);
            this.socket = new WebSocket(webSocketUrl);
            this.socket.onopen = () => {
                clearTimeout(timer);
                resolve();
            };
            this.socket.onerror = () => {
                clearTimeout(timer);
                reject(new Error(`${this.log.name}: connection error`));
            };
            this.socket.onmessage = (event) => {
                const fields = parse(event.data);
                this.log.push(fields.MessageType, fields);
            };
        });
    }

    send(fields) {
        this.socket.send(format(fields));
    }

    auth(sessionId) {
        return { SessionId: sessionId, UserId: this.user.id, Token: this.user.token };
    }

    async request(fields, responseType) {
        const since = this.log.mark();
        this.send(fields);
        const { data } = await this.log.waitFor(responseType, (e) => e.type === responseType, since);
        return data;
    }

    async createSession(userName) {
        const response = await this.request({ MessageType: 'NewSession', UserName: userName }, 'NewSessionResponse');
        if (response.Success !== 'true') {
            throw new Error(`NewSession failed: ${JSON.stringify(response)}`);
        }
        this.user = { id: response.UserId, token: response.Token, name: userName };
        return response.SessionId;
    }

    async joinSession(sessionId, userName) {
        const response = await this.request(
            { MessageType: 'JoinSession', SessionId: sessionId, UserName: userName, IsObserver: false },
            'JoinSessionResponse'
        );
        if (response.Success !== 'true') {
            throw new Error(`JoinSession failed: ${JSON.stringify(response)}`);
        }
        this.user = { id: response.UserId, token: response.Token, name: userName };
    }

    endSession(sessionId) {
        this.send({ MessageType: 'EndSessionMessage', ...this.auth(sessionId) });
    }

    close() {
        if (this.socket && this.socket.readyState <= 1) {
            this.socket.close();
        }
    }
}

module.exports = RawClient;
