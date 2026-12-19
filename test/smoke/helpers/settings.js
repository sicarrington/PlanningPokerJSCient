// Where the smoke tests point. Override with environment variables to test another deployment.
const settings = {
    webSocketUrl: process.env.SMOKE_WS_URL || 'wss://planningpokercore.sicarrington.com',
    apiUrl: process.env.SMOKE_API_URL || 'https://planningpokerapi.sicarrington.com',
    apiKey: process.env.PLANNINGPOKER_API_KEY || '',
    timeoutMs: Number(process.env.SMOKE_TIMEOUT_MS || 20000),
    // Shorter wait for checks that wait on something slow or expected not to happen.
    knownBugTimeoutMs: 8000,
    runId: `smoke-js-${Date.now()}`
};

if (!settings.apiKey) {
    throw new Error('PLANNINGPOKER_API_KEY is not set. The smoke tests need the REST API key; see test/smoke/README.md.');
}

module.exports = settings;
