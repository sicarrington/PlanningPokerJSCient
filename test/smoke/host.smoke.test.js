// The library plays the host of a real session; a raw client plays the participant.
// Tests run in order and share the session.
const { LibraryClient, participantIn } = require('./helpers/libraryClient');
const RawClient = require('./helpers/rawClient');
const { runId, knownBugTimeoutMs } = require('./helpers/settings');

describe('library as host (live services)', () => {
    const hostName = `${runId}-host`;
    const host = new LibraryClient('host');
    const participant = new RawClient('participant');
    let sessionId;
    let hostId;
    let sessionEnded = false;

    beforeAll(async () => {
        localStorage.clear();
        // Record uncaught errors (e.g. from library timers) so a test can check there are none.
        window.addEventListener('error', (event) => {
            event.preventDefault(); // recorded here, so don't also log it
            host.log.push('uncaught', event.error && event.error.message);
        });
        await host.connect();
    });

    afterAll(async () => {
        // Always end the session so smoke runs don't leave sessions behind.
        if (sessionId && !sessionEnded && host.isOpen) {
            host.pp.endSession(sessionId, hostId);
            await host.log.waitFor('cleanup end', (e) => e.type === 'raw:EndSessionResponse').catch(() => {});
        }
        host.close();
        participant.close();
    });

    test('creates a session and stores the host details', async () => {
        const reply = await host.createSession(hostName);

        expect(reply.type).toBe('createSessionSuccess');
        sessionId = reply.data[0];
        expect(sessionId).toMatch(/^\d{6,9}$/);

        const cached = JSON.parse(localStorage.getItem(sessionId));
        expect(cached).toMatchObject({ isHost: true, isObserver: false });
        expect(cached.id).toBeTruthy();
        expect(cached.token).toBeTruthy();
        hostId = cached.id;
    });

    test('a participant joining calls sessionStaleCallback with both users', async () => {
        const since = host.log.mark();
        await participant.connect();
        await participant.joinSession(sessionId, `${runId}-participant`);

        const session = await host.waitForSession('session with 2 participants', (s) => s.participants.length === 2, since);

        expect(session.sessionId).toBe(sessionId);
        expect(participantIn(session, hostId)).toMatchObject({ name: hostName, isHost: true });
        expect(participantIn(session, participant.user.id)).toMatchObject({ isHost: false });
        // The library refreshes its cached details from the session.
        expect(JSON.parse(localStorage.getItem(sessionId))).toMatchObject({ id: hostId, name: hostName, isHost: true });
    });

    test('a vote appears in the next refresh', async () => {
        const since = host.log.mark();
        host.pp.castVote(sessionId, hostId, hostName, 7); // 7 = Five

        await host.waitForSession('host vote of 7', (s) => participantIn(s, hostId)?.currentVote === 7, since);
    });

    test('changing the card set appears in the next refresh', async () => {
        const since = host.log.mark();
        host.pp.updateSessionProperties(sessionId, hostId, 3); // 3 = T-shirt sizes

        await host.waitForSession('story point type 3', (s) => s.storyPointType === 3, since);
    });

    test('resetting votes clears the vote', async () => {
        const since = host.log.mark();
        host.pp.resetVote(sessionId, hostId);

        await host.waitForSession('host vote reset to 0', (s) => participantIn(s, hostId)?.currentVote === 0, since);
    });

    test('removing the participant tells them the session ended', async () => {
        const hostSince = host.log.mark();
        const participantSince = participant.log.mark();
        const reply = await host.removeUserFromSession(sessionId, hostId, participant.user.id);

        expect(reply.type).toBe('removeUserSuccess');
        expect(reply.data[0]).toBe(sessionId);
        expect(reply.data[1].toLowerCase()).toBe(participant.user.id.toLowerCase());
        await participant.log.waitFor('SessionEndedMessage', (e) => e.type === 'SessionEndedMessage', participantSince);
        await host.waitForSession('session with only the host', (s) => s.participants.length === 1, hostSince);
    });

    test("removing someone who isn't in the session calls removeUserErrorCallback with the server's message", async () => {
        const reply = await host.removeUserFromSession(sessionId, hostId, participant.user.id);

        expect(reply.type).toBe('removeUserError');
        expect(reply.data[0]).toBe(sessionId);
        expect(reply.data[2]).toEqual(expect.any(String));
        expect(reply.data[2].length).toBeGreaterThan(0);
    });

    test('ending the session calls sessionEndedCallback and clears stored details', async () => {
        const since = host.log.mark();
        host.pp.endSession(sessionId, hostId);

        const ended = await host.log.waitFor('sessionEndedCallback', (e) => e.type === 'ended', since);
        sessionEnded = true;

        expect(ended.data).toBe(sessionId);
        expect(localStorage.getItem(sessionId)).toBeNull();
    });

    test('ending the session closes the socket', async () => {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        expect(host.isOpen).toBe(false);
    }, knownBugTimeoutMs);

    test('ending the session throws no uncaught errors', () => {
        expect(host.log.events.filter((e) => e.type === 'uncaught').map((e) => e.data)).toEqual([]);
    });
});
