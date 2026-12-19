// Everything passed to startConnection's errorCallback is a PlanningPokerError. Check `error.code`.
export const ErrorCodes = Object.freeze({
    // The WebSocket reported an error. The connection is probably unusable.
    CONNECTION_ERROR: 'CONNECTION_ERROR',
    // The server rejected a message: bad or stale token, not allowed, or malformed. It gives no reason.
    INVALID_MESSAGE: 'INVALID_MESSAGE',
    // Loading the session from the REST API failed (network, HTTP error other than 404, or bad response).
    SESSION_LOOKUP_FAILED: 'SESSION_LOOKUP_FAILED'
});

export class PlanningPokerError extends Error {
    constructor(code, message, { sessionId, status, cause } = {}) {
        super(message);
        this.name = 'PlanningPokerError';
        this.code = code;
        this.sessionId = sessionId;
        this.status = status;
        this.cause = cause;
    }
}
