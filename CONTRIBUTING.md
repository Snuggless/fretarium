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

### Custom-tuning validation fixture

Use the canonical theory exports when documenting or testing custom tunings:

```ts
import {
  createCustomTuning,
  type NoteEvent,
  type TheoryResult,
  type Tuning,
} from "@/lib/theory";

const noteStrings = ["D2", "A2", "D3", "G3", "B3", "D4"] as const;
const result: TheoryResult<Tuning> = createCustomTuning(noteStrings);
if (!result.ok) {
  throw new Error("Expected the documented custom tuning to be valid.");
}

const tuning: Tuning = result.value;
const strings: readonly NoteEvent[] = tuning.strings;
const invalidResult: TheoryResult<Tuning> = createCustomTuning([
  "D10",
  ...noteStrings.slice(1),
]);
```

The array and resulting string entries are ordered from the physical low
string to the physical high string, so index `0` is the physical low string.
The valid result must contain six canonical `NoteEvent` values in that same
order. Changing the first entry to `D10` produces an `out-of-range` error at
`tuning.strings[0].octave` with the message
`Note octave must be an integer from 0 through 9.`. Keep these expectations
covered by the maintained
[`pitch-tuning.test.ts`](tests/unit/theory/pitch-tuning.test.ts) assertions.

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

Run the repository hygiene gate before review with:

```bash
node scripts/check-repo-hygiene.mjs
```

The checker audits Git's index, not untracked or ignored build output. Stage
new and modified files before the local check so it evaluates the same blobs
that a pull request will publish. It rejects unreviewed file types, unsafe Git
modes, invalid text encoding or line endings, and mutable GitHub Actions
references.

To add a file format or new extensionless path, update the allowlist in
`scripts/check-repo-hygiene.mjs` only after reviewing its licensing, tooling,
binary/text treatment, and delivery impact. Keep `.gitattributes` consistent
with that treatment and add a focused checker test. Adding a format is a
policy decision, not an automatic escape hatch for a failing check.

The importable `.github/rulesets/main-protection.json` requires `quality`,
`no-merge`, and `hygiene`. Changing that file does not update GitHub by itself;
a repository administrator must apply the ruleset for branch enforcement to
take effect.

For focused INP benchmark validation, run `npm run e2e:performance`. It skips
the functional project dependencies and uses one worker. The normal
`npm run e2e` command still runs the complete functional matrix before the
isolated benchmark project.

## Pull requests

Keep changes scoped, explain the user impact, and link the relevant spec
requirement or issue. Do not include generated `out`, coverage, Playwright
reports, browser traces, tokens, personal data, or secrets. The pull request
template records the required checks.

## Blocking a merge with a label

Apply the exact `No Merge` label when a pull request must remain open despite
other passing checks. The `No Merge / no-merge` workflow fails while that label
is present and reruns on label changes and normal pull-request updates. Remove
the label to rerun the check successfully for the same head without adding a
new commit.

The default-branch ruleset requires `quality`, `no-merge`, and `hygiene` to pass.
`.github/rulesets/main-protection.json` is the committed configuration source;
changing that file alone does not update GitHub's active ruleset. Repository
admins must apply required-check changes to the active `Protect main` ruleset
and preserve unrelated active policy and bypass settings.

To verify the merge block on a pull request, confirm that adding `No Merge`
creates a failed `no-merge` check with the label-removal message. Remove the
label, confirm that the head SHA did not change, and wait for a fresh successful
`no-merge` check. Verify the label's exact name, description, color, and the
active ruleset's required contexts before relying on the block.

## Good first issues

Issues labelled `good first issue` are intentionally bounded and include a
verification route. Ask a maintainer if the issue's desired result is unclear
before expanding scope.

## Code of conduct

Participation is governed by the
[Contributor Covenant](CODE_OF_CONDUCT.md).
