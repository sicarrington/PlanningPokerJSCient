# CLAUDE.md

The `planningpoker` npm package: the browser JS client for the planning poker WebSocket protocol. The website
(`../PlanningPoker.Web.Static`, planningpoker.sicarrington.com) bundles it.

- **Protocol reference:** `../PlanningPoker.Core.Serverless/docs/protocol.md`. Read it before changing message
  handling.
- **REST API:** `../PlanningPoker.Api.Serverless.Ts`. The client uses `GET /sessions/{id}` with a `user-key` header.

## Commands

Use Node 24.

```sh
npm ci
npm test         # unit tests, with a fake WebSocket server (mock-socket)
npm run build    # webpack → dist/index.js (gitignored; built by CI and on npm pack)
npm run smoke    # builds, then tests against the live services; needs PLANNINGPOKER_API_KEY
```

## Commits and PRs: conventional commits

Write every commit message **and PR title** as a [conventional commit](https://www.conventionalcommits.org/):
`type(optional scope): summary`, for example `fix: report InvalidMessage through errorCallback`.

- Types: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`.
- Mark breaking changes with `!` (`feat!: …`) or a `BREAKING CHANGE:` footer.
- PR titles matter: a squash merge uses the title as the commit message.

## Versioning and releases

**Merging a PR that raises the `package.json` version publishes that version to npm.** `.github/workflows/publish.yml`
runs the tests and smoke tests, publishes, and creates the `vX.Y.Z` tag and GitHub release. Nothing else publishes.

- **Bump the version in the same PR** whenever the published package changes: `src/`, the build config, or anything
  else that changes `dist/index.js` or the shipped `package.json`. Use
  `npm version <patch|minor|major> --no-git-tag-version`.
- Choose the level from the change:
  - `fix`/`perf` → **patch**
  - `feat` → **minor**
  - breaking → **major**
  - `test`/`ci`/`docs`/`chore`/`refactor` with no change to the shipped package → **no bump**
- If a PR has several kinds of change, use the highest level.
- **Say so in the PR description**: either "Merging this releases planningpoker@X.Y.Z" or "No release".
- Never push tags, create releases or run `npm publish` by hand.
- After a release PR merges, check that the Publish run succeeded and tell the owner the version is live. Once a fix
  is on npm, the website (`../PlanningPoker.Web.Static`) needs updating to that version.

## Working agreements with the owner

- **Discuss before big changes.** When asked to "discuss first", analyse and don't edit.
- **Tests first.** Add a failing test, then the fix. Keep PRs focused.
- **Claude raises PRs and watches CI. The owner merges.** Never merge a PR.
- The front end must not break. The website's e2e tests (`tests/PlanningPoker.E2E` in that repo) are the check.
- Don't put the owner's personal details into requests to external services.

## Tests

- Unit tests: `test/planningpokerconnection/`.
  - Each test gets a fresh mock `Server` and clears `localStorage`.
  - Send only from `startConnection`'s `successCallback`: mock-socket rejects sends before the socket opens.
- Smoke tests: `test/smoke/`. See its README.
  - They run the built `dist/index.js` against the live services.
  - Each file uses the library as one user. A raw protocol client plays the other users.
  - Known bugs are recorded as `test.failing('… [known bug N]')`. When a fix lands, Jest flags the test; remove
    `.failing` in the same PR.
