// Wraps the *built* library (dist/index.js, what npm publishes) and records every callback it makes.
const PlanningPokerConnection = require('../../../dist/index.js');
const EventLog = require('./eventLog');
const { webSocketUrl, apiUrl, apiKey, timeoutMs } = require('./settings');

class LibraryClient {
    constructor(name, { key = apiKey } = {}) {
        this.log = new EventLog(name);
        this.pp = new PlanningPokerConnection(webSocketUrl, apiUrl, key);
    }

    connect() {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error(`${this.log.name}: connect timed out`)), timeoutMs);
            this.pp.startConnection({
                successCallback: () => {
                    clearTimeout(timer);
                    // Also record raw frames, to tell "server didn't reply" apart from "library didn't report it".
                    this.pp._connection.addEventListener('message', (e) => {
                        const type = (e.data.match(/MessageType:(.*)$/im) || [])[1];
                        this.log.push(`raw:${type}`, e.data);
                    });
                    resolve();
                },
                errorCallback: (error) => this.log.push('error', error),
                closeCallback: () => this.log.push('close'),
                sessionStaleCallback: (session) => this.log.push('stale', session),
                sessionEndedCallback: (sessionId) => this.log.push('ended', sessionId)
            });
        });
    }

    // Runs `action`, passing it callbacks named after the library's options, and waits for one to fire.
    async call(description, action) {
        const since = this.log.mark();
        action((name) => (...args) => this.log.push(name, args));
        const event = await this.log.waitFor(description, (e) => !e.type.startsWith('raw:') && !['stale', 'error'].includes(e.type), since);
        return event;
    }

    createSession(userName) {
        return this.call('createSession reply', (cb) =>
            this.pp.createSession(userName, {
                createSessionSuccessCallback: cb('createSessionSuccess'),
                createSessionErrorCallback: cb('createSessionError')
            }));
    }

    joinSession(sessionId, userName, isObserver = false) {
        return this.call('joinSession reply', (cb) =>
            this.pp.joinSession(sessionId, userName, isObserver, {
                joinSessionSuccessCallback: cb('joinSessionSuccess'),
                joinSessionErrorCallback: cb('joinSessionError')
            }));
    }

    subscribeSession(sessionId, userId) {
        return this.call('subscribeSession reply', (cb) =>
            this.pp.subscribeSession(sessionId, userId, {
                subscribeSuccessCallback: cb('subscribeSuccess'),
                subscribeErrorCallback: cb('subscribeError')
            }));
    }

    leaveSession(sessionId, userId) {
        return this.call('leaveSession reply', (cb) =>
            this.pp.leaveSession(sessionId, userId, {
                leaveSessionSuccessCallback: cb('leaveSessionSuccess'),
                leaveSessionErrorCallback: cb('leaveSessionError')
            }));
    }

    removeUserFromSession(sessionId, userId, userToRemoveId) {
        return this.call('removeUserFromSession reply', (cb) =>
            this.pp.removeUserFromSession(sessionId, userId, userToRemoveId, {
                removeUserSuccessCallback: cb('removeUserSuccess'),
                removeUserErrorCallback: cb('removeUserError')
            }));
    }

    // Waits for a sessionStaleCallback whose session passes `check`.
    waitForSession(description, check, since) {
        return this.log.waitFor(description, (e) => e.type === 'stale' && check(e.data), since).then((e) => e.data);
    }

    get isOpen() {
        return Boolean(this.pp._connection) && this.pp._connection.readyState === 1;
    }

    close() {
        if (this.isOpen) {
            this.pp.close();
        }
    }
}

const participantIn = (session, userId) =>
    session.participants.find((p) => p.id.toLowerCase() === String(userId).toLowerCase());

module.exports = { LibraryClient, participantIn, ErrorCodes: PlanningPokerConnection.ErrorCodes };
