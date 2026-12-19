// Fail fast with a clear message if the REST API rejects the key, instead of tests timing out later
// (the library ignores REST errors, so a bad key would otherwise look like a hang).
const { apiUrl, apiKey } = require('./helpers/settings');

module.exports = async () => {
    const response = await fetch(`${apiUrl}/sessions/000000001`, { headers: { 'user-key': apiKey } });
    if (response.status === 401) {
        throw new Error(
            `The REST API at ${apiUrl} rejected PLANNINGPOKER_API_KEY (HTTP 401). ` +
            'Check the key exists in the API users table, stored in UPPER CASE, with isAuthorised: true. ' +
            'Admin access is not needed.'
        );
    }
    if (response.status !== 404) {
        throw new Error(`Unexpected HTTP ${response.status} from ${apiUrl} when checking the API key.`);
    }
};
