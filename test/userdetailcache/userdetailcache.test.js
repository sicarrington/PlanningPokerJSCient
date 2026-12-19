import UserDetailCache from '../../src/UserDetailCache';

describe('UserDetailCache', () => {
    const sessionId = '123456789';
    const cache = new UserDetailCache();
    const stored = () => JSON.parse(localStorage.getItem(sessionId));

    beforeEach(() => {
        localStorage.clear();
    });

    test('caches, reads and removes user details for a session', () => {
        cache.cacheUserDetail(sessionId, 'user-1', 'Fred', true, false, 'token-1');

        expect(cache.getUserDetail(sessionId)).toEqual({ id: 'user-1', name: 'Fred', isHost: true, isObserver: false, token: 'token-1' });
        expect(cache.getUserToken(sessionId)).toBe('token-1');

        cache.removeUserToken(sessionId);
        expect(localStorage.getItem(sessionId)).toBeNull();
    });

    describe('sessionWasRefreshed', () => {
        const session = (participants) => ({ sessionId, storyPointType: 2, participants });

        test('updates the stored user from the session and keeps the token', () => {
            cache.cacheUserDetail(sessionId, 'user-1', '', false, false, 'token-1');

            cache.sessionWasRefreshed(session([
                { id: 'user-2', name: 'Alice', isHost: true, isObserver: false },
                { id: 'user-1', name: 'Fred', isHost: false, isObserver: true }
            ]));

            expect(stored()).toEqual({ id: 'user-1', name: 'Fred', isHost: false, isObserver: true, token: 'token-1' });
        });

        test('matches the user id regardless of case', () => {
            cache.cacheUserDetail(sessionId, 'ABC-1', '', false, false, 'token-1');

            cache.sessionWasRefreshed(session([{ id: 'abc-1', name: 'Fred', isHost: false, isObserver: false }]));

            expect(stored()).toMatchObject({ name: 'Fred', token: 'token-1' });
        });

        test('leaves the stored user alone when they are not in the session', () => {
            cache.cacheUserDetail(sessionId, 'user-1', 'Fred', false, false, 'token-1');

            expect(() => cache.sessionWasRefreshed(session([{ id: 'user-2', name: 'Alice', isHost: true, isObserver: false }]))).not.toThrow();

            expect(stored()).toEqual({ id: 'user-1', name: 'Fred', isHost: false, isObserver: false, token: 'token-1' });
        });

        test('does nothing when no user is stored for the session', () => {
            expect(() => cache.sessionWasRefreshed(session([{ id: 'user-1', name: 'Fred', isHost: false, isObserver: false }]))).not.toThrow();

            expect(localStorage.getItem(sessionId)).toBeNull();
        });
    });
});
