import { ErrorCodes, PlanningPokerError } from './PlanningPokerError';

export default class PlanningPokerService {

    constructor(apiUrl, apiKey) {
        this.apiUrl = apiUrl;
        this.apiKey = apiKey;
    }

    // Resolves to the session, or to null if it doesn't exist (HTTP 404).
    // Rejects with a PlanningPokerError (SESSION_LOOKUP_FAILED) for any other failure.
    getSessionDetails(sessionId) {
        const lookupFailed = (message, details) =>
            new PlanningPokerError(ErrorCodes.SESSION_LOOKUP_FAILED, message, { sessionId, ...details });

        return fetch(`${this.apiUrl}/sessions/${encodeURIComponent(sessionId)}`, {
            method: 'GET',
            headers: {
                'user-key': this.apiKey
            }
        }).then(response => {
            if (response.status === 404) {
                return null;
            }
            if (!response.ok) {
                throw lookupFailed(`Session lookup failed with HTTP ${response.status}`, { status: response.status });
            }
            return response.text().then(text => {
                try {
                    return JSON.parse(text);
                } catch (cause) {
                    throw lookupFailed('Session lookup returned an invalid response', { status: response.status, cause });
                }
            });
        }, cause => {
            throw lookupFailed('Session lookup request failed', { cause });
        });
    }

}
