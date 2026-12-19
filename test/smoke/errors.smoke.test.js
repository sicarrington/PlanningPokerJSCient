// Error paths against the live services.
const { LibraryClient, ErrorCodes } = require('./helpers/libraryClient');
const { runId, apiUrl, apiKey } = require('./helpers/settings');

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

    test('joinSessionErrorCallback receives the session id', () => {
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

    test('InvalidMessage is reported to errorCallback as INVALID_MESSAGE', async () => {
        const { data: error } = await client.log.waitFor('errorCallback', (e) => e.type === 'error');
        expect(error.code).toBe(ErrorCodes.INVALID_MESSAGE);
    });

    test('getSessionDetails returns null for a session that does not exist', async () => {
        const resultsSuccessCallback = jest.fn();
        const errorCallback = jest.fn();

        const session = await client.pp.getSessionDetails(unknownSessionId, { resultsSuccessCallback, errorCallback });

        expect(session).toBeNull();
        expect(resultsSuccessCallback).toHaveBeenCalledWith(null);
        expect(errorCallback).not.toHaveBeenCalled();
    });

    test('getSessionDetails reports a rejected API key as SESSION_LOOKUP_FAILED (401)', async () => {
        const badKeyClient = new LibraryClient('bad key', { key: 'not-a-real-key' });
        const errorCallback = jest.fn();

        const error = await badKeyClient.pp.getSessionDetails(unknownSessionId, { errorCallback }).catch((e) => e);

        expect(error).toMatchObject({ code: ErrorCodes.SESSION_LOOKUP_FAILED, status: 401, sessionId: unknownSessionId });
        expect(errorCallback).toHaveBeenCalledWith(error);
    });

    // The REST API contract the library relies on.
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
