// jsdom gives us window, localStorage and a real WebSocket, but not fetch.
// Expose Node's fetch so the library's REST calls reach the live API.
const { TestEnvironment } = require('jest-environment-jsdom');

class SmokeEnvironment extends TestEnvironment {
    constructor(config, context) {
        super(config, context);
        Object.assign(this.global, { fetch, Headers, Request, Response });
    }
}

module.exports = SmokeEnvironment;
