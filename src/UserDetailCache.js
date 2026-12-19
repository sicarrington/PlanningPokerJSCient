
export default class UserDetailCache {

    constructor() {

    }

    cacheUserDetail(sessionId, userId, userName, isHost, isObserver, token) {
        const userCache = {
            id: userId,
            name: userName,
            isHost: isHost,
            isObserver: isObserver,
            token: token
        }
        localStorage.setItem(sessionId, JSON.stringify(userCache));
    }
    getUserToken(sessionId) {
        const userCache = localStorage.getItem(sessionId);
        return JSON.parse(userCache).token;
    }

    removeUserToken(sessionId) {
        localStorage.removeItem(sessionId);
    }

    getUserDetail(sessionId) {
        return JSON.parse(localStorage.getItem(sessionId));
    }

    // Updates the stored user from a refreshed session. Leaves it alone if there's no stored user for the
    // session, or the user isn't in the session's participants.
    sessionWasRefreshed(sessionInformation) {
        const userCache = JSON.parse(localStorage.getItem(sessionInformation.sessionId));
        if (!userCache) {
            return;
        }

        const userDetail = (sessionInformation.participants || []).find(function (a) {
            return String(a.id).toLowerCase() === String(userCache.id).toLowerCase();
        });
        if (!userDetail) {
            return;
        }
        this.cacheUserDetail(sessionInformation.sessionId, userDetail.id, userDetail.name, userDetail.isHost, userDetail.isObserver, userCache.token);
    }
}