# Planning Poker JS Cient

Javascript library for planning poker.

[![CI](https://github.com/sicarrington/PlanningPokerJSCient/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/sicarrington/PlanningPokerJSCient/actions/workflows/ci.yml)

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
## Development

```sh
npm ci
npm test         # unit tests (fake WebSocket server)
npm run build    # builds dist/index.js
npm run smoke    # builds, then runs against the live services; needs PLANNINGPOKER_API_KEY
```

See [test/smoke/README.md](test/smoke/README.md) for the smoke tests.

## Releasing

Releases are published to npm only by the [Publish workflow](.github/workflows/publish.yml), so the published package
is always built from code on `master`. Each release carries an npm provenance record that links it to its commit and
workflow run.

1. In a PR, bump the version without creating a tag:
   ```sh
   npm version patch --no-git-tag-version   # or minor / major
   ```
   Merge the PR.
2. Tag the merged commit on `master` and push the tag:
   ```sh
   git checkout master && git pull
   git tag v1.0.12          # must match package.json, with a leading "v"
   git push origin v1.0.12
   ```
   Creating a GitHub release with that tag does the same.
3. The workflow then:
   - checks the tag matches `package.json`, the commit is on `master`, and that version isn't on npm yet
   - runs the unit tests and the smoke tests
   - publishes the package that the build job built and tested

To rehearse a release without publishing, run the Publish workflow by hand from the Actions tab. It runs every step
but uses `npm publish --dry-run`.

npm authenticates the workflow through trusted publishing (OIDC), so no npm token is stored. The trusted publisher on
npmjs.com is set to this repository and `publish.yml`, so don't rename the workflow file.
