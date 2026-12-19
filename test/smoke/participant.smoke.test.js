// The library plays a participant in a real session; a raw client plays the host.
// Tests run in order and share the session.
const { LibraryClient, participantIn } = require('./helpers/libraryClient');
const RawClient = require('./helpers/rawClient');
const { runId, knownBugTimeoutMs } = require('./helpers/settings');

describe('library as participant (live services)', () => {
    const participantName = `${runId}-participant`;
    const host = new RawClient('host');
    let participant = new LibraryClient('participant');
    let sessionId;
    let userId;
    let subscribeReply;

    beforeAll(async () => {
        localStorage.clear();
        await host.connect();
        sessionId = await host.createSession(`${runId}-host`);
        await participant.connect();
    });

    afterAll(() => {
        host.endSession(sessionId);
        participant.close();
        // Give the end message a moment to leave before closing.
        return new Promise((resolve) => setTimeout(() => {
            host.close();
            resolve();
        }, 500));
    });

    test('joins a session, stores its details and gets a refresh with both users', async () => {
        const since = participant.log.mark();
        const reply = await participant.joinSession(sessionId, participantName);

        expect(reply.type).toBe('joinSessionSuccess');
        expect(reply.data[0]).toBe(sessionId);

        const cached = JSON.parse(localStorage.getItem(sessionId));
        expect(cached).toMatchObject({ isHost: false, isObserver: false });
        expect(cached.token).toBeTruthy();
        userId = cached.id;

        const session = await participant.waitForSession('session with 2 participants', (s) => s.participants.length === 2, since);
        expect(participantIn(session, userId)).toMatchObject({ name: participantName, isHost: false });
    });

    test('becomes an observer and back', async () => {
        let since = participant.log.mark();
        participant.pp.becomeObserver(sessionId, userId);
        await participant.waitForSession('participant is observer', (s) => participantIn(s, userId)?.isObserver === true, since);
        expect(JSON.parse(localStorage.getItem(sessionId)).isObserver).toBe(true);

        since = participant.log.mark();
        participant.pp.becomeVoter(sessionId, userId);
        await participant.waitForSession('participant is voter', (s) => participantIn(s, userId)?.isObserver === false, since);
        expect(JSON.parse(localStorage.getItem(sessionId)).isObserver).toBe(false);
    });

    test('reconnects, resubscribes and loads the session from the REST API', async () => {
        participant.close();
        participant = new LibraryClient('participant (reconnected)');
        await participant.connect();

        const since = participant.log.mark();
        subscribeReply = await participant.subscribeSession(sessionId, userId);
        expect(subscribeReply.type).toBe('subscribeSuccess');

        // The server sends no refresh after subscribing; the library fetches the session over REST.
        const session = await participant.waitForSession('session loaded over REST', () => true, since);
        expect(session.sessionId).toBe(sessionId);
        expect(session.participants).toHaveLength(2);
    });

    // Known bug 5: subscribe callbacks get `undefined` instead of the session id.
    // Remove `.failing` when it's fixed.
    test.failing('subscribeSuccessCallback receives the session id [known bug 5]', () => {
        expect(subscribeReply.data[0]).toBe(sessionId);
    });

    test('leaves the session and clears stored details', async () => {
        const hostSince = host.log.mark();
        const reply = await participant.leaveSession(sessionId, userId);

        expect(reply.type).toBe('leaveSessionSuccess');
        expect(reply.data).toEqual([sessionId, userId]);
        expect(localStorage.getItem(sessionId)).toBeNull();

        await host.log.waitFor('refresh with only the host', (e) => {
            if (e.type !== 'RefreshSession' || !e.data.SessionInformation) return false;
            return JSON.parse(atob(e.data.SessionInformation)).participants.length === 1;
        }, hostSince);
    }, knownBugTimeoutMs * 4);
});
