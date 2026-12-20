# Planning Poker JS Client

JavaScript client library for the planning poker WebSocket protocol, used by
[planningpoker.sicarrington.com](https://planningpoker.sicarrington.com).

[![CI](https://github.com/sicarrington/PlanningPokerJSCient/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sicarrington/PlanningPokerJSCient/actions/workflows/ci.yml)
[![npm version](https://badge.fury.io/js/planningpoker.svg)](https://badge.fury.io/js/planningpoker)

```sh
npm install planningpoker
```

## Example usage

Contact me for the service addresses and an API key.

``` javascript
import PlanningPokerConnection from 'planningpoker';

var ErrorCodes = PlanningPokerConnection.ErrorCodes;

var connection = new PlanningPokerConnection(webSocketUrl, apiUrl, apiKey);

connection.startConnection({
    successCallback: function () {
        // Only send once the socket is open.
        connection.createSession("Alice", {
            createSessionSuccessCallback: function (sessionId) { /* show the session */ },
            createSessionErrorCallback: function () { /* "couldn't create a session" */ }
        });
    },
    sessionStaleCallback: function (session) { /* render session.participants */ },
    sessionEndedCallback: function (sessionId) { /* go back to the start page */ },
    errorCallback: function (error) {
        if (error.code === ErrorCodes.CONNECTION_ERROR) { /* lost connection */ }
        else if (error.code === ErrorCodes.INVALID_MESSAGE) { /* action rejected */ }
        else if (error.code === ErrorCodes.SESSION_LOOKUP_FAILED) { /* couldn't load the session */ }
    },
    closeCallback: function () { /* reconnect if needed */ }
});
```

### `startConnection` callbacks

All are optional.

| Callback | Called when | Arguments |
|---|---|---|
| `successCallback` | The socket opens. Send messages only after this. | none |
| `errorCallback` | Something went wrong in the background. See [Errors](#errors). | a `PlanningPokerError` |
| `closeCallback` | The socket closes, except after `close()`, `leaveSession()` or a session ending. | none |
| `sessionStaleCallback` | The session changed. The library has refreshed the user's stored details. | the session (`sessionId`, `storyPointType`, `participants`) |
| `sessionEndedCallback` | The session ended, this user was removed, or the session no longer exists. The library has closed the socket and cleared the user's stored details. | session id |

### Request callbacks

Some requests take their own callbacks for the server's direct reply, passed as the last argument (all optional):

| Request | Success callback (arguments) | Error callback (arguments) |
|---|---|---|
| `createSession(userName, {...})` | `createSessionSuccessCallback(sessionId)` | `createSessionErrorCallback()` |
| `joinSession(sessionId, userName, isObserver, {...})` | `joinSessionSuccessCallback(sessionId)` | `joinSessionErrorCallback(sessionId)` |
| `subscribeSession(sessionId, userId, {...})` | `subscribeSuccessCallback(sessionId)` | `subscribeErrorCallback(sessionId, errorMessage)` |
| `leaveSession(sessionId, userId, {...})` | `leaveSessionSuccessCallback(sessionId, userId)` | `leaveSessionErrorCallback(sessionId, userId, errorMessage)` |
| `removeUserFromSession(sessionId, userId, userToRemoveId, {...})` | `removeUserSuccessCallback(sessionId, userToRemoveId)` | `removeUserErrorCallback(sessionId, userToRemoveId, errorMessage)` |

`errorMessage` is the server's explanation, e.g. that the user isn't in the session.

Votes, observer changes, resetting votes, changing the card set and ending a session have no direct reply. Their
outcome arrives through `sessionStaleCallback` (or `sessionEndedCallback`), and a rejected request through
`errorCallback` with `INVALID_MESSAGE`.

### Errors

`errorCallback` always receives a `PlanningPokerError`, a subclass of `Error`. Check its `code`:

| `code` | Meaning | Also set |
|---|---|---|
| `CONNECTION_ERROR` | The WebSocket reported an error. The connection is probably unusable. | `cause`: the WebSocket error event |
| `INVALID_MESSAGE` | The server rejected a message: a bad or stale token, an action that isn't allowed, or a malformed message. The server gives no reason. | |
| `SESSION_LOOKUP_FAILED` | Loading the session from the REST API failed: network error, an HTTP error other than 404, or a bad response. | `sessionId`, `status` (HTTP), `cause` |

The codes are available as constants:

``` javascript
var ErrorCodes = PlanningPokerConnection.ErrorCodes;

function onError(error) {
    if (error.code === ErrorCodes.CONNECTION_ERROR) {
        // show the "lost connection" screen
    } else if (error.code === ErrorCodes.INVALID_MESSAGE) {
        // e.g. "That action was rejected", or "Your session has expired" if still loading
    } else if (error.code === ErrorCodes.SESSION_LOOKUP_FAILED) {
        // "Couldn't load the session"
    }
}
```

A session that no longer exists (HTTP 404) isn't an error: it calls `sessionEndedCallback`.

`getSessionDetails(sessionId, { resultsSuccessCallback, errorCallback })` calls `resultsSuccessCallback` with the
session, or with `null` if it doesn't exist. On failure it calls `errorCallback` with a `PlanningPokerError`. It also
returns the promise.

### Upgrading from 1.x to 2.0

- `errorCallback` now receives a `PlanningPokerError` instead of the WebSocket error's `data`. It's also called for
  rejected messages (`INVALID_MESSAGE`) and failed session lookups (`SESSION_LOOKUP_FAILED`). **If your handler treats
  every call as a lost connection, check `error.code` first.**
- `invalidMessageCallback` (added in 1.1.0) is removed. Use `errorCallback` and `INVALID_MESSAGE`.
- A refresh or subscribe for a session that no longer exists now calls `sessionEndedCallback`. Before, it threw, or
  left the page loading.

## Development

```sh
npm ci
npm test         # unit tests (fake WebSocket server)
npm run build    # builds dist/index.js
npm run smoke    # builds, then runs against the live services; needs PLANNINGPOKER_API_KEY
```

See [test/smoke/README.md](test/smoke/README.md) for the smoke tests.

## Releasing

**Merging a PR that bumps the version releases it.** The [Publish workflow](.github/workflows/publish.yml) runs on every
push to `main`. When `package.json` has a version higher than the one on npm, it:

1. runs the unit tests and the smoke tests
2. publishes the package that the build job built and tested, with an npm provenance record linking it to its commit
   and workflow run
3. creates the `vX.Y.Z` tag and a GitHub release

Pushes that don't change the version do nothing. Nobody publishes from a laptop.

Bump the version in the PR that changes the published package. Choose the level from the
[conventional commit](https://www.conventionalcommits.org/) type:

| Change | Bump | Example |
|---|---|---|
| `fix:`, `perf:` | patch | 1.0.11 → 1.0.12 |
| `feat:` | minor | 1.0.12 → 1.1.0 |
| Breaking change (`feat!:`, or a `BREAKING CHANGE:` footer) | major | 1.1.0 → 2.0.0 |
| `test:`, `ci:`, `docs:`, `chore:`, `build:`, `refactor:` | none, no release | |

```sh
npm version patch --no-git-tag-version   # or minor / major; updates package.json and package-lock.json
```

To rehearse a release without publishing, run the Publish workflow by hand on the version-bump branch, from the Actions
tab or with `gh workflow run publish.yml --ref <branch>`. It runs every step, but uses `npm publish --dry-run` and
creates no tag or release. It needs a version npm doesn't have yet, because npm refuses even a dry run otherwise.

npm authenticates the workflow through trusted publishing (OIDC), so no npm token is stored. The trusted publisher on
npmjs.com is set to this repository and `publish.yml`, so don't rename the workflow file.
