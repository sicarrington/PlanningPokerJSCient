// Error paths against the live services.
// Checks marked [known bug N] use test.failing: they pass while the known bug exists.
// When a bug is fixed, Jest reports the failing test as passing unexpectedly; then remove `.failing`.
const { LibraryClient } = require('./helpers/libraryClient');
const { runId, knownBugTimeoutMs, apiUrl, apiKey } = require('./helpers/settings');

const unknownSessionId = '000000001';

describe('error paths (live services)', () => {
    const client = new LibraryClient('client');
    let joinReply;
    let sessionId;
    let userId;
    let realToken;

    beforeAll(async () => {
        localStorage.clear();
        await client.connect();
    });

    afterAll(async () => {
        if (sessionId && client.isOpen) {
            localStorage.setItem(sessionId, JSON.stringify({ ...JSON.parse(localStorage.getItem(sessionId)), token: realToken }));
            client.pp.endSession(sessionId, userId);
            await client.log.waitFor('cleanup end', (e) => e.type === 'raw:EndSessionResponse').catch(() => {});
        }
        client.close();
    });

    test('joining a session that does not exist calls joinSessionErrorCallback', async () => {
        joinReply = await client.joinSession(unknownSessionId, `${runId}-nobody`);

        expect(joinReply.type).toBe('joinSessionError');
    });

    // Known bug 6: the callback gets `undefined` instead of the session id.
    test.failing('joinSessionErrorCallback receives the session id [known bug 6]', () => {
        expect(joinReply.data[0]).toBe(unknownSessionId);
    });

    test('the server answers a message with a bad token with InvalidMessage', async () => {
        const created = await client.createSession(`${runId}-host`);
        sessionId = created.data[0];
        const cached = JSON.parse(localStorage.getItem(sessionId));
        userId = cached.id;
        realToken = cached.token;
        localStorage.setItem(sessionId, JSON.stringify({ ...cached, token: 'not-the-real-token' }));

        const since = client.log.mark();
        client.pp.resetVote(sessionId, userId);

        await client.log.waitFor('raw InvalidMessage', (e) => e.type === 'raw:InvalidMessage', since);
    });

    // Known bug 1: the InvalidMessage branch is unreachable, so errorCallback is never called.
    test.failing('InvalidMessage is reported through errorCallback [known bug 1]', async () => {
        await client.log.waitFor('errorCallback("Invalid message")', (e) => e.type === 'error', 0, knownBugTimeoutMs);
    }, knownBugTimeoutMs * 2);

    // What the library has to handle for known bug 3. Today getSessionDetails tries to JSON.parse the empty
    // 404 body, which throws inside a promise nobody handles, so callers never hear back. Jest fails any test
    // with an unhandled rejection (even test.failing), so the library side is covered by unit tests until
    // the fix; then add a smoke test that getSessionDetails calls errorCallback here.
    test('the REST API answers 404 with an empty body for an unknown session', async () => {
        const response = await fetch(`${apiUrl}/sessions/${unknownSessionId}`, { headers: { 'user-key': apiKey } });

        expect(response.status).toBe(404);
        expect(await response.text()).toBe('');
    });

    test('the REST API refuses requests without the API key', async () => {
        const response = await fetch(`${apiUrl}/sessions/${unknownSessionId}`);

        expect(response.status).toBe(401);
    });
});
