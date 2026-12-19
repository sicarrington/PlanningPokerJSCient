const { timeoutMs: defaultTimeoutMs } = require('./settings');

// Records everything a client receives, so tests can wait for an event that may already have arrived.
// Use mark() before an action and pass it to waitFor() so earlier events can't satisfy a later check.
class EventLog {
    constructor(name) {
        this.name = name;
        this.events = [];
        this.waiters = new Set();
    }

    push(type, data) {
        const event = { type, data };
        this.events.push(event);
        for (const waiter of [...this.waiters]) {
            if (waiter.match(event)) {
                waiter.resolve(event);
            }
        }
    }

    mark() {
        return this.events.length;
    }

    waitFor(description, match, since = 0, timeoutMs = defaultTimeoutMs) {
        const existing = this.events.slice(since).find(match);
        if (existing) {
            return Promise.resolve(existing);
        }
        return new Promise((resolve, reject) => {
            const waiter = {
                match,
                resolve: (event) => {
                    clearTimeout(timer);
                    this.waiters.delete(waiter);
                    resolve(event);
                }
            };
            const timer = setTimeout(() => {
                this.waiters.delete(waiter);
                const seen = this.events.slice(since).map((e) => e.type).join(', ') || 'nothing';
                reject(new Error(`${this.name}: timed out after ${timeoutMs}ms waiting for ${description} (saw: ${seen})`));
            }, timeoutMs);
            this.waiters.add(waiter);
        });
    }
}

module.exports = EventLog;
