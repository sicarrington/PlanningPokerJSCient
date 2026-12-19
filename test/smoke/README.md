# Smoke tests

Run the **built** library (`dist/index.js`, what npm publishes) against the live services:

- WebSocket: `wss://planningpokercore.sicarrington.com`
- REST API: `https://planningpokerapi.sicarrington.com`

They create real sessions with names starting `smoke-js-`, and end them afterwards.

## Running

```sh
PLANNINGPOKER_API_KEY=... npm run smoke
```

`npm run smoke` builds first. `npm test` doesn't run these tests.

| Variable | Default | |
|---|---|---|
| `PLANNINGPOKER_API_KEY` | (required) | REST API key, sent as the `user-key` header |
| `SMOKE_WS_URL` | live WebSocket URL | Test another deployment |
| `SMOKE_API_URL` | live REST API URL | Test another deployment |
| `SMOKE_TIMEOUT_MS` | `20000` | How long to wait for each reply |

The API key needs **no admin access**. It must exist in the REST API's API users table, with `apiKey` stored in
**UPPER CASE** (the API upper-cases the header before looking it up) and `isAuthorised: true`. Before the tests run,
a quick check (`globalSetup.js`) stops the run with a clear message if the API rejects the key.

In CI, `.github/workflows/smoke.yml` runs these tests on pushes to `main`, nightly, and on demand. The API key comes
from the `PLANNINGPOKER_API_KEY` repository secret.

## How the tests work

- The library stores one user per session in `localStorage`, as one browser would. So each test file uses the library
  as **one** user, and a small raw protocol client (`helpers/rawClient.js`) plays everyone else.
  - `host.smoke.test.js`: the library is the host.
  - `participant.smoke.test.js`: the library is a participant.
  - `errors.smoke.test.js`: covers the error paths.
- Tests within a file run in order and share one session.
- This repo doesn't repeat the server's protocol checks, which live in the server repo
  (`PlanningPoker.Core.Serverless/smoke`). It checks that the library handles real replies correctly.

## Known bugs

A known, unfixed bug can be recorded as `test.failing('… [known bug N]')`. The test passes while the bug exists. Once
the bug is fixed, Jest reports the test as failing ("passed unexpectedly"). Remove `.failing` then, so the test guards
the fix. There are none at the moment.
