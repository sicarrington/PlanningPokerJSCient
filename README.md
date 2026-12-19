# Planning Poker JS Cient

Javascript library for planning poker.

[![CI](https://github.com/sicarrington/PlanningPokerJSCient/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/sicarrington/PlanningPokerJSCient/actions/workflows/ci.yml)

[![npm version](https://badge.fury.io/js/planningpoker.svg)](https://badge.fury.io/js/planningpoker)

## Example usage
Contact me for access details

``` javascript

var planningPokerConnection = new PlanningPokerConnection(
    [websocketaddress],
    [apiaddress],
    [apikey]);

planningPokerController.startConnection({
    successCallback: webSocketOpenSuccessCallback,
    errorCallback: webSocketErrorCallback
});

```

### `startConnection` callbacks

All are optional.

| Callback | Called when | Arguments |
|---|---|---|
| `successCallback` | The socket opens. Send messages only after this. | none |
| `errorCallback` | The socket reports an error. | the error's `data` |
| `closeCallback` | The socket closes, except after `close()`, `leaveSession()` or a session ending. | none |
| `sessionStaleCallback` | The session changed. The library has refreshed the user's stored details. | the session (`sessionId`, `storyPointType`, `participants`) |
| `sessionEndedCallback` | The session ended, or this user was removed. The library has closed the socket and cleared the user's stored details. | session id |
| `invalidMessageCallback` | The server rejected a message: a bad or stale token, an action that isn't allowed, or a malformed message. The server gives no reason. | none |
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
