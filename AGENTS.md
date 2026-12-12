# Fretarium agent guide

Fretarium is a privacy-first, offline guitar-theory workbench. Version 1 is a
six-string guitar product with a static browser client; keep it useful without
accounts, audio, or a runtime service.

Use the root `AGENTS.md` as the canonical repository guidance. Applicable files
under `.github/instructions/` add narrower scope. The requirements, design, and
task plan remain the product source of truth.

## Toolchain and source map

Use the committed versions in `package.json`, `package-lock.json`, `.nvmrc`, and
`.npmrc`.

- Next.js 16.5.1 App Router and React 19.3.1
- Strict TypeScript 7.0.2 with the TypeScript 7 native `tsc`
- Tailwind CSS 4.3.5
- Node.js 26.15.0 and npm 12.2.3
- Vitest 5.1.2, Playwright 1.65.2, and Workbox 7.4.1

| Path                                                                         | Responsibility                                                    |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `app/`                                                                       | Static App Router pages and global styling                        |
| `components/`                                                                | Feature UI and the shared accessible fretboard                    |
| `lib/theory/`                                                                | Framework- and browser-free music-theory logic                    |
| `lib/state/`, `lib/storage/`                                                 | Client state, versioned persistence, migration, and import/export |
| `lib/pwa/`                                                                   | Browser-side service-worker lifecycle                             |
| `lib/strings/`                                                               | Centralized user-facing strings                                   |
| `lib/key-explorer/`, `lib/progressions/`, `lib/scales-view/`, `lib/trainer/` | Feature-specific client models and behavior                       |
| `scripts/`                                                                   | Static-export, PWA, icon, validation, and preview tooling         |
| `public/`                                                                    | Local static assets and icons                                     |
| `tests/unit/`, `tests/e2e/`                                                  | Unit/component fixtures and browser flows                         |
| `docs/specs/`                                                                | Requirements, architecture, and implementation plan               |

## Architecture invariants

- Keep production delivery to Next.js static export and deploy the generated
  `out/` tree to the root of `https://fretarium.com/`. Leave
  `NEXT_PUBLIC_BASE_PATH` empty for production; retain `/fretarium` support for
  explicit sub-path builds. Normalize every route, public asset, manifest, and
  service-worker URL with the shared base-path handling.
- Do not add route handlers, middleware, server actions, ISR, redirects,
  rewrites, request-time rendering, or other runtime server dependencies.
- Keep `lib/theory/` free of React, Next.js, DOM, browser storage, URL, service-
  worker, and framework imports. Derive pitch, tuning, chord, scale, key, and
  position results there; pass plain serializable inputs across the boundary.
- Generate chord voicings from authored interval formulas and instrument
  constraints. Do not copy, import, or commit a proprietary chord-shape chart
  or dataset.
- Keep persisted product data in the versioned `fretarium:state` browser-storage
  envelope. Validate the complete shape, perform known migrations in pure code,
  and preserve unsupported raw data rather than overwriting it.
- Make imports atomic: validate size, schema, version, and every record before
  mutating current state. Keep quota, denial, migration, import, and storage
  failures visible; never claim a save, import, reset, or migration succeeded
  when it did not.
- Keep runtime behavior private and same-origin. Do not add analytics, cookies,
  telemetry, secrets, remote fonts, remote assets, APIs, or other external
  runtime requests.
- Use original or compatibly licensed assets with required attribution. Keep
  all user-facing copy in `lib/strings/`, including validation and recovery
  messages.

## Theory and browser behavior

- Cover pitch spelling and enharmonic behavior, preset/custom six-string
  tunings, physical fret ranges, capo-open strings, chord inversions, muted
  strings, and no-result branches with theory fixtures.
- Apply capo once and report absolute physical fret numbers. Treat handedness as
  a visual fretboard transform that does not change pitch, string indices, or
  fingering calculations.
- Keep scale and position results traceable to the documented low-string
  anchors and physical fret windows. Include position, fret, and out-of-range
  edge cases when those calculations change.
- Preserve offline PWA behavior: all v1 routes and required same-origin assets
  must remain usable after the first complete load, and service-worker scope,
  cache contents, updates, and registration failures must remain base-path
  safe and visible.

## Accessibility and responsive requirements

- Make every interactive path keyboard-operable with visible focus. Give every
  fretboard an equivalent structured list and accessible name/description.
- Communicate root, correctness, and state with text, symbols, or shape in
  addition to colour. Check contrast in dark and light themes.
- Keep controls and fretboard targets at least 44 by 44 CSS pixels, support a
  320 CSS-pixel layout and 200% zoom, and respect `prefers-reduced-motion`.
- Test representative offline, dark/light, keyboard-only, and mobile states.
  Do not depend on audio for any v1 interaction.

## Commands

Use Node.js 26.15.0 and npm 12.2.3. Install from the lockfile with `npm ci`.
Start local development with `npm run dev`.

| Purpose                | Command                                        |
| ---------------------- | ---------------------------------------------- |
| Format check / write   | `npm run format` / `npm run format:write`      |
| Lint                   | `npm run lint`                                 |
| Strict type check      | `npm run typecheck`                            |
| Unit/component tests   | `npm test`                                     |
| Watch tests / coverage | `npm run test:watch` / `npm run test:coverage` |
| Root static export     | `npm run build`                                |
| Pages static export    | `npm run build:pages`                          |
| Export preview         | `npm run preview`                              |
| Playwright             | `npm run e2e`                                  |
| Headed Playwright      | `npm run e2e:headed`                           |
| Lighthouse             | `npm run lighthouse`                           |
| Verify an export       | `npm run validate:static`                      |
| Generate icons         | `npm run icons:generate`                       |

For a `/fretarium` sub-path compatibility preview, run `npm run build:pages`,
set `NEXT_PUBLIC_BASE_PATH=/fretarium`, then run `npm run preview`. Run the
smallest focused test while iterating. Before review, run every quality command
relevant to the changed risk. The documented cross-cutting sequence is:

```bash
npm run format
npm run lint
npm run typecheck
npm run test:coverage
npm run build:pages
NEXT_PUBLIC_BASE_PATH=/fretarium npm run validate:static
NEXT_PUBLIC_BASE_PATH=/fretarium npm run e2e
```

The `.npmrc` `legacy-peer-deps=true` setting and TypeScript 6 alias are
intentional. Next 16.5.1's ESLint preset still needs the legacy compiler API,
while `@typescript/native` supplies TypeScript 7's `tsc`. See `docs/tooling.md`;
do not flag or remove the TypeScript 6 alias casually.

## Targeted validation matrix

| Change                                 | Minimum evidence                                                                                                               |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Instructions or other Markdown         | Targeted Prettier check and link/path inspection                                                                               |
| `lib/theory/` or theory data           | Focused Vitest golden/negative fixtures and `npm run typecheck`                                                                |
| Components, controls, or strings       | Focused unit/component tests plus keyboard and Axe checks for changed states                                                   |
| Storage, migration, or import/export   | Unit schema/migration matrix and Playwright denial, quota, corrupt-data, and atomic-import checks                              |
| Routes, URLs, assets, manifest, or PWA | `npm run build:pages`, `npm run validate:static` under the Pages base path, and relevant Playwright offline/base-path coverage |
| Responsive, theme, or visual behavior  | Dark/light, reduced-motion, 320-pixel, 200%-zoom, and affected mobile browser checks                                           |
| Release-wide or cross-cutting behavior | The complete command sequence in `CONTRIBUTING.md` and the current CI workflow                                                 |

Do not duplicate the full specification here. Read
`docs/specs/requirements.md`, `docs/specs/design.md`, and
`docs/specs/tasks.md`; also consult `README.md`, `CONTRIBUTING.md`,
`docs/tooling.md`, `docs/privacy.md`, and `docs/later.md` for the documented
privacy, tooling, and v1 scope decisions.
