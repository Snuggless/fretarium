# Contributing to Fretarium

Fretarium welcomes focused changes that preserve its privacy, static-export,
accessibility, and music-theory boundaries. Read the
[specification](docs/specs/requirements.md), [design](docs/specs/design.md),
and [task plan](docs/specs/tasks.md) before proposing a feature.

## Development setup

1. Use Node 26.15.0 from `.nvmrc` and npm 12.2.3 from `package.json`.
2. Run `npm ci` from a fresh clone.
3. Run `npm run dev` and open `http://localhost:3000`.
4. Run the smallest relevant test while iterating.
5. Run all applicable quality commands before requesting review.

No secret, account, microphone permission, database, or network service is
required for local development.

## Change rules

- Keep all music-theory behavior in framework-free `lib/theory` modules.
- Generate chord voicings. Do not import or copy chord charts or shape
  datasets.
- Keep product data in the versioned, validated browser-storage boundary.
- Do not add server routes, server actions, middleware, request-time rendering,
  analytics, telemetry, remote fonts, remote assets, or runtime APIs.
- Preserve the configured base path in routes, public assets, manifest, and
  service-worker code. Production uses the empty base path at `fretarium.com`;
  `/fretarium` remains supported for explicit sub-path builds.
- Maintain keyboard, screen-reader, reduced-motion, dark-theme, 320-pixel, and
  200%-zoom behavior.
- Centralize new user-facing strings in `lib/strings`.

## Tests and evidence

Add focused unit or component tests for introduced behavior. Add or update
Playwright coverage for user flows, keyboard behavior, mobile layout, and
same-origin requests. For pure theory changes, include golden and negative
fixtures rather than relying on a UI test.

Before a review, run:

```bash
npm run format
npm run lint
npm run typecheck
npm run test:coverage
npm run build:pages
NEXT_PUBLIC_BASE_PATH=/fretarium npm run validate:static
NEXT_PUBLIC_BASE_PATH=/fretarium npm run e2e
```

For focused INP benchmark validation, run `npm run e2e:performance`. It skips
the functional project dependencies and uses one worker. The normal
`npm run e2e` command still runs the complete functional matrix before the
isolated benchmark project.

## Pull requests

Keep changes scoped, explain the user impact, and link the relevant spec
requirement or issue. Do not include generated `out`, coverage, Playwright
reports, browser traces, tokens, personal data, or secrets. The pull request
template records the required checks.

## Good first issues

Issues labelled `good first issue` are intentionally bounded and include a
verification route. Ask a maintainer if the issue's desired result is unclear
before expanding scope.

## Code of conduct

Participation is governed by the
[Contributor Covenant](CODE_OF_CONDUCT.md).
