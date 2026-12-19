import PlanningPokerService from '../../src/PlanningPokerService';
import { ErrorCodes, PlanningPokerError } from '../../src/PlanningPokerError';

describe('PlanningPokerService.getSessionDetails', () => {
    const apiUrl = 'https://api.example.test';
    const apiKey = 'test-key';
    const session = { sessionId: '123456789', storyPointType: 2, participants: [] };

    function respond(status, body) {
        global.fetch = jest.fn().mockResolvedValue({
            status,
            ok: status >= 200 && status < 300,
            text: () => Promise.resolve(body)
        });
    }

    afterEach(() => {
        delete global.fetch;
    });

    test('requests the session with the API key', async () => {
        respond(200, JSON.stringify(session));

        await new PlanningPokerService(apiUrl, apiKey).getSessionDetails('123456789');

        expect(global.fetch).toHaveBeenCalledWith(`${apiUrl}/sessions/123456789`, {
            method: 'GET',
            headers: { 'user-key': apiKey }
        });
    });

    test('encodes the session id in the URL', async () => {
        respond(200, JSON.stringify(session));

        await new PlanningPokerService(apiUrl, apiKey).getSessionDetails('12/3?x');

        expect(global.fetch.mock.calls[0][0]).toBe(`${apiUrl}/sessions/12%2F3%3Fx`);
    });

    test('resolves to the session', async () => {
        respond(200, JSON.stringify(session));

        await expect(new PlanningPokerService(apiUrl, apiKey).getSessionDetails('123456789')).resolves.toEqual(session);
    });

    test('resolves to null when the session does not exist (404)', async () => {
        respond(404, '');

        await expect(new PlanningPokerService(apiUrl, apiKey).getSessionDetails('123456789')).resolves.toBeNull();
    });

    test.each([401, 500, 503])('rejects with SESSION_LOOKUP_FAILED and the status for HTTP %i', async (status) => {
        respond(status, '');

        const error = await new PlanningPokerService(apiUrl, apiKey).getSessionDetails('123456789').catch(e => e);

        expect(error).toBeInstanceOf(PlanningPokerError);
        expect(error).toMatchObject({ code: ErrorCodes.SESSION_LOOKUP_FAILED, status, sessionId: '123456789' });
    });

    test('rejects with SESSION_LOOKUP_FAILED when the response is not JSON', async () => {
        respond(200, 'not json');

        const error = await new PlanningPokerService(apiUrl, apiKey).getSessionDetails('123456789').catch(e => e);

        expect(error).toMatchObject({ code: ErrorCodes.SESSION_LOOKUP_FAILED, status: 200 });
        expect(error.cause).toBeInstanceOf(SyntaxError);
    });

    test('rejects with SESSION_LOOKUP_FAILED when the request fails', async () => {
        const networkError = new TypeError('Failed to fetch');
        global.fetch = jest.fn().mockRejectedValue(networkError);

        const error = await new PlanningPokerService(apiUrl, apiKey).getSessionDetails('123456789').catch(e => e);

        expect(error).toMatchObject({ code: ErrorCodes.SESSION_LOOKUP_FAILED, sessionId: '123456789' });
        expect(error.cause).toBe(networkError);
    });
});
