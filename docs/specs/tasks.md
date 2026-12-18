---
post_title: "Fretarium v1 implementation task plan"
author1: "Snuggless"
post_slug: "fretarium-v1-tasks"
microsoft_alias: "n/a"
featured_image: ""
categories:
  - "software"
tags:
  - "tasks"
  - "traceability"
  - "guitar"
ai_note: "Drafted with GitHub Copilot from the approved planning brief."
summary: "Dependency-aware implementation backlog for Fretarium v1."
post_date: "2026-12-10"
---

## How to use this backlog

Tasks are ordered by dependency, not by team preference. Each phase has an
acceptance gate. A task is complete only when its expected outcome and
verification evidence pass. No task below authorizes work before the plan is
approved; this document is the future implementation sequence.

IDs in the "Requirement IDs" line point to `requirements.md`. The risk flag
marks work that must stop and produce a decision or evidence fixture before
dependent work continues.

## Phase 0 - Specification gate

**Phase acceptance.** Fretarium is the approved name, the three specification
documents are approved, and the user has accepted or changed the documented
defaults.

### T-000 - Approving the specification

- **Description:** Review and approve `requirements.md`, `design.md`, and this
  task plan. Record decisions for string count, voicing/playability, scale
  positions, plan location, and custom-domain scope.
- **Expected outcome:** An approved plan baseline is committed before any
  application repository is created.
- **Dependencies:** Name availability screen; user review.
- **Requirement IDs:** BRD-001 and every requirement through release coverage.
- **Verification:** Approval record identifies the exact specification version.
- **Risk:** Scope lock.

## Phase 1 - Repository and open-source scaffolding

**Phase acceptance.** The public repository contains legal/community scaffolding,
reproducible npm tooling, and passing contribution checks.

### T-001 - Creating the public repository

- **Description:** Create public `Snuggless/fretarium`; add MIT `LICENSE` dated
  2026 and configure the default branch and repository ownership.
- **Expected outcome:** The approved empty repository exists with correct
  identity and licensing.
- **Dependencies:** T-000.
- **Requirement IDs:** BRD-001, OSS-001, OSS-002.
- **Verification:** Public visibility, owner, slug, branch, and `LICENSE`
  content are inspected.

### T-002 - Adding community governance

- **Description:** Add README skeleton, CONTRIBUTING, Contributor Covenant CODE
  OF CONDUCT, SECURITY, and CHANGELOG; add issue, PR, CODEOWNERS, labels, and
  `good first issue` seeds; configure Dependabot.
- **Expected outcome:** A contributor can report work, open a secure PR, and
  find an appropriately labelled small task without maintainer guesswork.
- **Dependencies:** T-001.
- **Requirement IDs:** OSS-003, OSS-004, OSS-005, OSS-007, OSS-008, OSS-009,
  OSS-010, PRV-003, DOC-001.
- **Verification:** Template smoke test, label audit, link audit, and licence
  audit.

### T-003 - Bootstrapping tooling and quality gates

- **Description:** Initialize the npm project with the approved App Router,
  strict TypeScript, Tailwind, EditorConfig, ESLint, Prettier, `.gitignore`,
  `.nvmrc`, `engines`, `packageManager`, lockfile, and scripts.
- **Expected outcome:** A fresh clone installs reproducibly and exposes named
  scripts for every CI action.
- **Dependencies:** T-001.
- **Requirement IDs:** OSS-006, OSS-007, ARC-001, ARC-002, ARC-003, ARC-006,
  I18N-001.
- **Verification:** Clean install, lint, type-check, and empty baseline test.

## Phase 2 - Static Pages deployment and CI

**Phase acceptance.** A hello-world release is deployed at the root of
`https://fretarium.com/`; assets and links work there, and an explicit
`/fretarium` build proves sub-path compatibility.

### T-004 - Deploying the static hello-world proof

- **Description:** Add the Next.js static export configuration, build-time base
  path helper, trailing slash behavior, unoptimized images, `.nojekyll`,
  hello-world page, and official Pages deploy workflow.
- **Expected outcome:** `https://fretarium.com/` serves the static page with
  root-relative route, chunk, stylesheet, and public-asset URLs. The legacy
  `snuggless.github.io/fretarium/` URL redirects to the custom domain.
- **Dependencies:** T-003.
- **Requirement IDs:** ARC-004, ARC-005, ARC-006, ARC-007, ARC-008, ARC-011,
  ARC-012.
- **Verification:** Local root build and static validation, explicit sub-path
  build and validation, deployed custom-domain smoke test, and generated-tree
  assertions.
- **Risk:** **High - Root and sub-path URLs.** Stop dependent work if the
  deployed root or explicit sub-path asset requests are incorrect.

### T-005 - Establishing pull-request CI

- **Description:** Add PR CI for lint, type-check, Vitest, static export, export
  path assertions, Playwright, and dependency security/license review; upload
  artifacts, keep permissions minimal, and provide an importable default-branch
  ruleset requiring one approval and the atomic `quality` check.
- **Expected outcome:** An invalid type, lint, test, export, or browser path
  cannot merge without visible evidence, and an unreviewed or stale pull
  request cannot merge to the protected default branch.
- **Dependencies:** T-003, T-004.
- **Requirement IDs:** OSS-012, OSS-013, ARC-009, ARC-010, ARC-013.
- **Verification:** Intentional branch checks for one passing and one failing
  run; Playwright executes against `out`; the ruleset JSON is inspected and a
  protected test pull request proves one-review and current-branch behavior.

## Phase 3 - Pure theory engine and risk gates

**Phase acceptance.** Pitch, tuning, voicing, positions, and key behavior pass
golden and negative unit tests with no React/browser dependency.

### T-006 - Implementing pitch, intervals, spelling, and tuning

- **Description:** Implement pitch-class arithmetic, note parsing and spelling,
  intervals, transposition, note-at-fret, standard/preset tuning, and validated
  custom six-string tuning.
- **Expected outcome:** All downstream features consume one framework-free
  theory model and receive identical tuning-aware note results.
- **Dependencies:** T-003, T-005.
- **Requirement IDs:** ARC-003, THY-001, THY-002, THY-003, THY-004.
- **Verification:** Vitest golden, malformed input, enharmonic, octave-wrap, and
  mutation-safety tests.

### T-007 - Applying capo and handedness semantics

- **Description:** Add capo-aware physical fret/sounding pitch calculation and
  establish a data-preserving visual handedness transform.
- **Expected outcome:** A capo changes sounding pitches without changing stored
  tuning, and handedness changes presentation only.
- **Dependencies:** T-006.
- **Requirement IDs:** THY-005, THY-006.
- **Verification:** Standard, capo 2, capo 12, and alternate-tuning fixtures.

### T-008 - Proving and implementing chord qualities and voicings

- **Description:** Author the approved chord interval catalog, implement
  exhaustive bounded candidate search, fingering/barre solving, structural
  deduplication, stable difficulty ordering, and theoretical validation.
- **Expected outcome:** Every voicing accepted by the bounded playability rules
  is returned, all required tones are present, and no copied shape dataset is
  used.
- **Dependencies:** T-006, T-007.
- **Requirement IDs:** CHD-001, CHD-003, CHD-004, CHD-005, CHD-006, CHD-007,
  CHD-008, CHD-015.
- **Verification:** Voicing fixture report, negative constraints, result
  counts, ordering snapshot, 50 ms target benchmark, and mutation tests.
- **Risk:** **High - fingering quality.** A musician reviews the report before
  any voicing UI is created.

### T-009 - Implementing scale definitions and position generation

- **Description:** Author scale interval definitions and implement whole-neck
  derivation, independently selected five-box parent-pentatonic windows,
  six-note degree positions, default CAGED major/mode shapes, and tonic-relative
  seven-note 3NPS patterns.
- **Expected outcome:** The generator returns deterministic, clipped physical
  patterns for standard, alternate, and capo tunings. Pentatonic anchors remain
  visible independently of their window starts; seven-note patterns carry
  exact per-string notes, anchor/hand metadata, and modal parent context.
- **Dependencies:** T-006, T-007.
- **Requirement IDs:** SCA-001, SCA-004, SCA-005, SCA-006, SCA-007, SCA-009,
  SCA-012, SCA-013, SCA-014, SCA-015, SCA-017, SCA-018, SCA-019, SCA-020,
  SCA-022.
- **Verification:** A major pentatonic frets 4-7 with anchor 5, A minor
  pentatonic frets 5-8, A major position 2 at 6-10, A minor position 3 at
  9-13, distinct non-octave-repeated position 5 geometry, two-location-per-string
  fixtures across roots, alternate tuning/capo matrices, blues-parent coverage,
  F-sharp major shapes at starts 1, 4, 6, 8, and 10, D major 3NPS position 7 at
  frets 9-14, G Ionian upper-string frets through 8,
  A Dorian/G Ionian pitch-location equivalence, CAGED shape IDs, and an
  unsupported CAGED/tuning result. Six-note degree fixtures remain unchanged;
  seven-note degree-window generation remains unavailable.
- **Risk:** **High - position semantics.** Musician review is a gate for UI
  work.

### T-010 - Implementing key analysis

- **Description:** Generate circle ordering, key signatures, relative keys,
  scale-degree chords, Roman numerals, and progression template chords.
- **Expected outcome:** Chord templates, circle, and scale links share one
  key-analysis model.
- **Dependencies:** T-006, T-008, T-009.
- **Requirement IDs:** CHD-013, CHD-014, KEY-001, KEY-002, KEY-003, KEY-005.
- **Verification:** All twelve major/minor cases, enharmonic spelling, and
  template expansion fixtures.

## Phase 4 - Shared fretboard and app foundation

**Phase acceptance.** The shared SVG renderer is semantically equivalent to its
data and all future views can consume it without repeated diagram logic.

### T-011 - Building the accessible fretboard renderer

- **Description:** Implement the responsive SVG component, configurable range,
  string array, markers, labels, root/selected/correct/incorrect/muted states,
  handedness, and structured note-list equivalent.
- **Expected outcome:** Chords, scales, and trainer can display one validated
  visual model with consistent mobile and screen-reader behavior.
- **Dependencies:** T-006, T-007.
- **Requirement IDs:** FRT-001, FRT-002, FRT-003, FRT-004, FRT-005, FRT-006,
  A11Y-003, A11Y-004.
- **Verification:** Semantic component tests, Axe, snapshots in dark/light,
  left-hand comparison, and 320-pixel overflow check.

### T-012 - Proving settings, theme, and hydration behavior

- **Description:** Implement the deterministic app shell, global settings
  contract, client provider, pre-paint theme bootstrap, and post-hydration state
  adoption without using browser-only values in SSR output.
- **Expected outcome:** Stored dark/light/system settings hydrate without a
  console mismatch or visible incorrect-theme frame.
- **Dependencies:** T-003, T-006.
- **Requirement IDs:** DAT-001, DAT-004, THM-001, THM-002.
- **Verification:** Stored/system/corrupt/denied-storage matrix and visual
  Playwright hydration check.
- **Risk:** **High - hydration/local storage.** Prove this harness before the
  feature providers depend on it.

## Phase 5 - Persistence and data safety

**Phase acceptance.** Browser state is validated, migrated, exported, imported,
and safely degraded across denied, corrupt, or full storage conditions.

### T-013 - Implementing the versioned state repository

- **Description:** Add the `fretarium:state` envelope, complete guards, known
  migrations, safe synchronous save, and clear error results.
- **Expected outcome:** Valid data hydrates and saves; corrupt, unavailable, or
  future data is never silently replaced.
- **Dependencies:** T-012.
- **Requirement IDs:** DAT-002, DAT-003, DAT-005, ERR-001.
- **Verification:** Version, malformed, denied, quota, and future-schema
  fixtures.

### T-014 - Implementing JSON export and import

- **Description:** Generate a versioned JSON download and parse imports with
  byte, record, enum, range, duplicate, and unknown-schema checks before one
  atomic state replacement.
- **Expected outcome:** Valid data round-trips and invalid data preserves the
  current state with field-specific messages.
- **Dependencies:** T-013.
- **Requirement IDs:** DAT-006, DAT-007, DAT-008, DAT-009.
- **Verification:** Round-trip download, large payload, malformed JSON,
  unknown fields, duplicate IDs, and atomic no-change tests.

## Phase 6 - Chords and progressions

**Phase acceptance.** A user can construct a progression, examine every accepted
voicing, persist choices, use templates, and reopen the same state.

### T-015 - Building the progression editor

- **Description:** Implement root/quality controls and ordered chord append,
  replace, remove, and reorder behavior with an empty-state and validation copy.
- **Expected outcome:** The user can create a valid in-memory progression without
  presentation-specific voicing logic.
- **Dependencies:** T-011, T-012, T-013, T-008.
- **Requirement IDs:** CHD-001, CHD-002, CHD-013.
- **Verification:** Keyboard, pointer, and screen-reader component/e2e flows.

### T-016 - Building the voicing gallery and filters

- **Description:** Display generated complete voicing results in virtualized or
  paged cards with finger, barre, open, mute, neck region, and difficulty
  filters; preserve unfiltered count and show no-results actions.
- **Expected outcome:** Every generated shape is reachable and the user can
  select a stable voicing without blocking the page.
- **Dependencies:** T-008, T-011, T-015.
- **Requirement IDs:** CHD-004, CHD-005, CHD-006, CHD-007, CHD-008, CHD-009,
  CHD-010.
- **Verification:** Result identity, filters, pagination/virtualization,
  impossible result state, and voicing benchmark e2e.

### T-017 - Completing progression persistence and helpers

- **Description:** Add saved progression list/name/rename/reorder/delete/reopen,
  selected voicing snapshots, Roman-numeral view, and key/template helpers.
- **Expected outcome:** Saved progression behavior survives refresh, export,
  import, tuning changes, and template use without losing selected shapes.
- **Dependencies:** T-013, T-014, T-015, T-016, T-010.
- **Requirement IDs:** CHD-011, CHD-012, CHD-013, CHD-014.
- **Verification:** CRUD e2e, persistence refresh, delete confirmation,
  template expansion, and Roman numeral matrix.

## Phase 7 - Scales and positions

**Phase acceptance.** Every v1 scale is available across whole-neck and
explicitly named pattern-position views and shareable with validation-safe
URLs.

### T-018 - Building the scale explorer

- **Description:** Implement scale/root/spelling flow, descriptions, whole-neck
  and pattern selectors, explicit system labels, label modes, root highlighting,
  modal parent details, and non-scale toggle.
- **Expected outcome:** A user can move among all required scales while tuning,
  capo, handedness, and labels stay synchronized.
- **Dependencies:** T-009, T-011, T-012, T-013.
- **Requirement IDs:** SCA-001, SCA-002, SCA-003, SCA-008, SCA-009, SCA-016,
  SCA-018, SCA-019, SCA-020, SCA-022.
- **Verification:** Scale catalog, mobile view switching, note-list semantic
  output, and setting synchronization e2e.

### T-019 - Adding scale deep links

- **Description:** Parse and serialize a validated query for scale, root, view,
  explicit pattern-system/version, position or shape, and label state under the
  base path; migrate removed position-only, `degree-per-position`, and
  transitional five-shape links to current CAGED state and surface invalid
  values without evaluating raw input.
- **Expected outcome:** A shared scale view restores consistently from a static
  Pages URL and never corrupts settings or stored data.
- **Dependencies:** T-018, T-004.
- **Requirement IDs:** SCA-010, SCA-011, SCA-021.
- **Verification:** Current v2 round trip, old-link semantic migration,
  invalid enum/system/range, extra values, CAGED letter identifiers, and
  static sub-path e2e.

## Phase 8 - Circle of fifths and key explorer

**Phase acceptance.** Selecting a key produces correct theory and links to
chord/progression and scale workflows.

### T-020 - Building the circle and key explorer

- **Description:** Render the interactive key circle, key signature, relative
  key, diatonic Roman numeral table, and destination links to templates and
  scales.
- **Expected outcome:** The key explorer is keyboard-accessible and uses only
  the shared key-analysis model.
- **Dependencies:** T-010, T-012, T-017, T-019.
- **Requirement IDs:** KEY-001, KEY-002, KEY-003, KEY-004, KEY-005.
- **Verification:** All-key theory integration, keyboard ring navigation, and
  destination-route e2e.

### T-020A - Refining selected-key readability

- **Description:** Use a bright amber surface, fixed dark ink, and a non-colour
  selection edge for the selected circle node; preserve legible note, mode, and
  relative labels, independent keyboard focus, accidental spelling, 44px
  targets, and page containment at narrow widths and 200% zoom.
- **Expected outcome:** The selected key is readable at a glance in light and
  dark themes without changing ring theory, selection semantics, routes, or
  offline behavior.
- **Dependencies:** T-020.
- **Requirement IDs:** KEY-006, A11Y-001, A11Y-002, A11Y-004, A11Y-005,
  UX-001, UX-002.
- **Verification:** All-key component semantics, 4.5:1 measured contrast in
  both themes, Axe, separate keyboard focus, sharp/flat fit at 320px, reduced
  motion, 200% zoom, static build, and destination-regression e2e.

### T-020B - Adding contextual circle spelling

- **Description:** Add an in-page sharp/flat control to the circle, initialize
  it once from the global accidental preference without writing that global
  setting, keep the selected pitch/mode/position stable, and regenerate all key
  and destination labels from the circle-local preference.
- **Expected outcome:** A user can switch circle spelling in place without
  transposition or selection loss, then continue into a scale or progression
  with the chosen spelling context.
- **Dependencies:** T-012, T-019, T-020, T-033.
- **Requirement IDs:** KEY-005, KEY-007, KEY-008, KEY-009.
- **Verification:** Live component switching, keyboard/Axe coverage, global
  setting isolation, local reset on circle reload, destination navigation,
  offline-compatible static build, 320 CSS-pixel containment, and 200% zoom.

## Phase 9 - Fretboard trainer

**Phase acceptance.** All three no-audio practice modes work by keyboard and
pointer and maintain correct local statistics.

### T-021 - Implementing trainer modes

- **Description:** Add string/note/all-instance selection generation, configurable
  string/fret/accidental controls, answer feedback, and fretboard interactions.
- **Expected outcome:** Each mode has unambiguous targets and accepts all and
  only the required physical positions.
- **Dependencies:** T-006, T-011, T-012.
- **Requirement IDs:** TRN-001, TRN-002, TRN-003, TRN-006.
- **Verification:** Keyboard-only completion, all-instance fixtures, no-audio
  execution, and deterministic seed tests.

### T-022 - Completing trainer statistics

- **Description:** Record attempts, correct answers, current/best streak, rates,
  local persistence, and confirmed trainer-only reset.
- **Expected outcome:** Refreshing preserves cumulative statistics and reset
  cannot delete progressions or settings.
- **Dependencies:** T-013, T-014, T-021.
- **Requirement IDs:** TRN-004, TRN-005, TRN-007.
- **Verification:** Attempt sequence, refresh, export/import, and reset-isolation
  e2e.

## Phase 10 - PWA and offline

**Phase acceptance.** The installed app's complete v1 route set is usable offline
under the Pages sub-path and updates are explicitly user-controlled.

### T-023 - Generating manifest and Workbox service worker

- **Description:** Add original install icons, base-path-aware manifest
  generation, Workbox postbuild generation, registration, and update UI.
- **Expected outcome:** The final `out` contains a valid manifest and same-scope
  service worker with a revised precache of all required assets.
- **Dependencies:** T-004, T-005, and at least T-015, T-018, T-020, T-021 routes.
- **Requirement IDs:** PWA-001, PWA-002, PWA-004, PWA-005, PWA-006.
- **Verification:** Build artifact assertions, manifest parser, registration
  scope, no external cache target, and update simulation.
- **Risk:** **High - service worker sub-path.** No release gate can waive
  offline deployment evidence.

### T-024 - Verifying first-load and offline behavior

- **Description:** Add Playwright tests that wait for control, move offline,
  reload each v1 route, use local functionality, and audit all network requests.
- **Expected outcome:** Fretarium remains fully usable after first online load
  and an uncached/failing PWA capability never breaks online operation.
- **Dependencies:** T-023 and all v1 route tasks.
- **Requirement IDs:** PWA-003, PWA-005, PWA-006, PRV-001, PRV-002.
- **Verification:** Offline route matrix, external request failure, and
  registration-failure test.

## Phase 11 - Accessibility, performance, and compatibility

**Phase acceptance.** All quality budgets pass on the complete, production-like
Pages build in automated and documented manual checks.

### T-025 - Completing the accessibility pass

- **Description:** Run keyboard, focus, accessible-name, structured diagram,
  color-independent-state, contrast, reduced-motion, and touch-target reviews
  across every route and state.
- **Expected outcome:** WCAG 2.2 AA issues found by automated and manual checks
  are fixed in components or shared tokens.
- **Dependencies:** T-011, T-015 through T-024.
- **Requirement IDs:** FRT-003, FRT-005, A11Y-001, A11Y-002, A11Y-003,
  A11Y-004, A11Y-005, UX-001, UX-002, UX-003.
- **Verification:** Axe in both themes, keyboard e2e, manual screen-reader
  checklist, 200% zoom, reduced motion, and 320-pixel checks.

### T-026 - Meeting performance and Lighthouse budgets

- **Description:** Split route features, inspect bundle composition, measure
  voicing interactions, optimize static assets, and run mobile Lighthouse
  against the deployed release candidate. Isolate the Playwright INP benchmark
  after the functional browser matrix so unrelated parallel work cannot
  contaminate the 200 ms budget.
- **Expected outcome:** Initial JS is at most 250 kB compressed and all four
  Lighthouse categories score 90+, with the stated LCP/INP/CLS limits.
- **Dependencies:** T-024, T-025.
- **Requirement IDs:** PERF-001, PERF-002, PERF-003, PERF-004.
- **Verification:** Bundle report, browser metrics, isolated and repeated
  one-worker INP evidence, full-matrix project scheduling, and preserved
  Lighthouse artifacts in the release evidence.

### T-027 - Completing browser and mobile compatibility

- **Description:** Test latest-two Chrome, Edge, Firefox, iOS Safari/WebKit, and
  Android Chrome workflows, with phone-held fretboard scrolling and zoom.
- **Expected outcome:** No browser-specific crash, unusable input, hidden
  control, persistence break, or service-worker scope failure remains.
- **Dependencies:** T-024, T-025, T-026.
- **Requirement IDs:** BRS-001, UX-001, UX-002, UX-003.
- **Verification:** Playwright/browser matrix and recorded manual iOS/Android
  smoke evidence.

## Phase 12 - Documentation, privacy review, and release

**Phase acceptance.** The public docs match behavior, the privacy/license audit
is clean, every v1 gate passes, and a tagged v1.0.0 is live.

### T-028 - Finalizing project and user documentation

- **Description:** Replace README skeleton with what/why, demo, screenshots,
  an original banner, CI/deployment badges, complete features, quick start,
  scripts, stack, roadmap/Later, privacy, browser matrix, and licence. Move
  approved planning artifacts to
  `docs/specs/`; complete contribution/release security guidance.
- **Expected outcome:** Users and contributors can understand, run, validate, and
  safely extend the app without inferring undocumented behavior.
- **Dependencies:** T-002, T-025, T-026, T-027.
- **Requirement IDs:** OSS-003, OSS-007, OSS-008, OSS-009, OSS-010, OSS-011,
  DAT-009, PRV-003, I18N-001, DOC-001.
- **Verification:** Fresh-clone quick start, broken-link check, spec/doco diff,
  screenshot update, and peer documentation review.

### T-029 - Auditing privacy and third-party assets

- **Description:** Inspect dependencies, browser requests, cookies, storage,
  fonts, images, icons, copied text, and build outputs for tracking, external
  calls, secrets, or incompatible licences.
- **Expected outcome:** The release sends no application data or external
  runtime requests and every distributable asset is attributable.
- **Dependencies:** T-024, T-028.
- **Requirement IDs:** OSS-009, OSS-010, PRV-001, PRV-002, PRV-003, PWA-006.
- **Verification:** Dependency/source audit, blocked-origin Playwright pass,
  cookie inspection, secret scan, and attribution review.

### T-030 - Releasing v1.0.0

- **Description:** Run the complete acceptance matrix, update CHANGELOG and
  version, tag the exact build, deploy Pages from `main`, and publish release
  notes with the verified demo URL and spec links.
- **Expected outcome:** A reproducible tagged `v1.0.0` is live with no unresolved
  release-gate failure and the project roadmap identifies Later work only.
- **Dependencies:** T-001 through T-029.
- **Requirement IDs:** ARC-011, REL-001, and all prior requirements as release
  gates.
- **Verification:** Immutable tag, clean CI, deployed smoke/offline test,
  Lighthouse reports, changelog/version match, and maintainer sign-off.

## Phase 13 - Search discoverability

**Phase acceptance.** Search metadata and crawler files are present in both
root and explicit `/fretarium` static exports without adding runtime services.

### T-031 - Adding canonical SEO metadata and crawler files

- **Description:** Add page-specific titles and descriptions, production-root
  canonical and social metadata, homepage `WebSite` structured data, static
  robots and sitemap files, and noindex directives for utility-only routes.
- **Expected outcome:** Search engines can crawl and distinguish the public
  product pages while the export remains static and privacy-preserving.
- **Dependencies:** T-004, T-028.
- **Requirement IDs:** SEO-001 through SEO-005.
- **Verification:** Root and `/fretarium` builds, static SEO artifact checks,
  unique metadata assertions, canonical sitemap validation, and noindex checks.
- **Operational follow-up:** Verify the domain in Google Search Console and
  Bing Webmaster Tools, submit the sitemap, inspect canonical URLs, and
  confirm production redirects.

## Phase 14 - Native deep-link sharing

**Phase acceptance.** Supported devices can invoke a native share sheet for a
validated scale URL; unsupported and failure paths retain an accessible Copy
link fallback without expanding the privacy or runtime-network boundary.

### T-032 - Sharing scale deep links through native share sheets

- **Description:** Add a reusable browser capability/result adapter, expose a
  capability-gated Share action beside Copy link in the scale share panel, use
  centralized localized payload/status strings, and preserve responsive focus
  and 44-pixel target behavior.
- **Expected outcome:** A supported browser opens the operating system's share
  interface with only the validated scale view URL and localized text.
  Unsupported, cancelled, and failed operations retain Copy link and report the
  correct accessible state.
- **Dependencies:** T-004, T-019, T-025, T-027.
- **Requirement IDs:** SHR-001 through SHR-007.
- **Verification:** Adapter unit matrix, component exact-payload and status
  fixtures, Playwright supported/unsupported/cancellation/failure/copy matrix,
  320-pixel and 200%-zoom checks, Pages base-path validation, network audit, and
  physical iOS/Android smoke evidence when devices are available.
- **Risk:** **Medium - Native platform behavior.** Automated browser stubs
  prove request construction and result handling; physical-device verification
  remains required for the operating system presentation itself.

## Phase 15 - Progression spelling preference

**Phase acceptance.** A user can switch chord-progression note spelling in place
without changing progression data, with the choice accessible, persisted, and
responsive.

### T-033 - Adding the progression sharp/flat control

- **Description:** Add an accessible control to the progression builder, wire
  it to the existing global accidental setting, project all progression chord
  labels through the active preference, and preserve key-required accidental
  spellings only when they match that preference.
- **Expected outcome:** Root options, active and saved progression labels, and
  voicing root labels switch between sharp and flat spellings while chord
  records, selected voicings, and order remain unchanged.
- **Dependencies:** T-015, T-017, T-025.
- **Requirement IDs:** CHD-016, CHD-017, CHD-018.
- **Verification:** Formatter and component mutation tests, keyboard/Axe flow,
  persistence reload, offline-compatible static build, 320 CSS-pixel
  no-overflow and 200% zoom checks.

## Phase 16 - Pull-request merge blocking

**Phase acceptance.** Maintainers can apply the exact `No Merge` label to block
a pull request, remove it without a commit, and observe a fresh passing required
check while the active default-branch ruleset requires both `quality` and
`no-merge`.

### T-034 - Requiring the No Merge label check

- **Description:** Create the conspicuous `No Merge` repository label, add a
  lightweight pull-request workflow that fails on exact label membership and
  reruns on label and head updates, require its stable `no-merge` check in the
  committed and active rulesets, and document maintainer operation.
- **Expected outcome:** A labeled pull request cannot merge; removing the label
  produces a passing check for the unchanged current head.
- **Dependencies:** T-005.
- **Requirement IDs:** OSS-014, OSS-015, OSS-016, OSS-017.
- **Verification:** Label metadata inspection, formatter and YAML/JSON checks,
  committed and live ruleset inspection, and a real pull-request label
  add/remove test with the same head SHA.

## Phase 17 - Consolidated repository hygiene

**Phase acceptance.** Git-tracked content, action references, and required
status policy are checked by one fast local and CI-owned gate.

### T-035 - Enforcing repository hygiene

- **Description:** Add explicit Git attribute normalization, a dependency-free
  index/blob checker, focused negative fixtures, immutable GitHub Actions refs,
  a dedicated hygiene workflow, and the corresponding required ruleset status.
- **Expected outcome:** Unreviewed extensions and modes, invalid text blobs,
  and mutable action refs fail locally and in CI without inspecting ignored
  generated output or requiring application dependencies.
- **Dependencies:** T-005.
- **Requirement IDs:** OSS-018, OSS-019, OSS-020, OSS-021.
- **Verification:** Focused Vitest fixtures for every failure class, direct
  fresh-checkout checker runs, workflow/ruleset inspection, action-pin audit,
  formatting, lint, type-check, and unit-test coverage.

## Phase 18 - Saved progression comparison

**Phase acceptance.** Saved chords and their selected voicings can be compared
without changing the working builder or the stored progression.

### T-036 - Viewing saved progression chords

- **Description:** Expand saved progressions inline into responsive ordered
  chord cards with compact diagrams and disclosed voicing details; derive
  selected shapes using the saved instrument snapshot, explain context
  differences, and preserve explicit unavailable states.
- **Expected outcome:** Viewing is read-only and an explicit Edit transition
  protects unsaved builder changes with confirmation.
- **Dependencies:** T-011, T-015, T-016, T-017, T-025.
- **Requirement IDs:** CHD-019 through CHD-022.
- **Verification:** Component and Playwright coverage for state preservation,
  context mismatches, responsive layout, keyboard access, Axe, and offline use.

## Cross-phase risk gates

| Gate | Owner evidence | Blocks |
|---|---|---|
| RG-001 Production root and sub-path compatibility | T-004 artifact and URL request list | All route work |
| RG-002 Voicing quality | T-008 fixture report and musician review | T-016 |
| RG-003 Scale positions | T-009 fixtures and musician review | T-018 |
| RG-004 Hydration/theme | T-012 storage/theme Playwright matrix | Feature providers using persistence |
| RG-005 Offline PWA | T-024 offline route matrix at root and optional `/fretarium/` | T-030 |
| RG-006 Accessibility | T-025 WCAG 2.2 AA evidence | T-030 |
| RG-007 Performance | T-026 budgets and Lighthouse report | T-030 |

## Requirement-to-task traceability index

| Requirement group | Primary task IDs |
|---|---|
| BRD-001, OSS-001 through OSS-017 | T-000, T-001, T-002, T-005, T-028, T-029, T-034 |
| OSS-018 through OSS-021 | T-035 |
| ARC-001 through ARC-003, ARC-006, I18N-001 | T-003 |
| ARC-004 through ARC-008, ARC-011 through ARC-012 | T-004 |
| ARC-009 through ARC-010, ARC-013 | T-005 |
| THY-001 through THY-004 | T-006 |
| THY-005 through THY-006 | T-007 |
| CHD-001, CHD-003 through CHD-008, CHD-015 | T-008, T-016 |
| CHD-002, CHD-009 through CHD-014 | T-015, T-016, T-017 |
| CHD-016 through CHD-018 | T-033 |
| CHD-019 through CHD-022 | T-036 |
| SCA-001, SCA-004 through SCA-007, SCA-009, SCA-012 through SCA-015, SCA-017 through SCA-020, SCA-022 | T-009, T-018 |
| SCA-002, SCA-003, SCA-008, SCA-016 | T-018 |
| SCA-010 through SCA-011, SCA-021 | T-019 |
| SHR-001 through SHR-007 | T-032 |
| FRT-001 through FRT-006 | T-011 |
| KEY-001 through KEY-009 | T-010, T-020, T-020B |
| DAT-001 through DAT-005 | T-012, T-013 |
| DAT-006 through DAT-009 | T-014, T-028 |
| THM-001 through THM-002 | T-012 |
| TRN-001 through TRN-003, TRN-006 | T-021 |
| TRN-004 through TRN-005, TRN-007 | T-022 |
| PWA-001, PWA-002, PWA-004 through PWA-006 | T-023 |
| PWA-003, PWA-005, PWA-006 | T-024 |
| A11Y-001 through A11Y-005, UX-001 through UX-003 | T-011, T-025, T-027 |
| PERF-001 through PERF-003 | T-026 |
| SEO-001 through SEO-005 | T-031 |
| BRS-001 | T-027 |
| PRV-001 through PRV-003 | T-024, T-028, T-029 |
| ERR-001 | T-013 |
| DOC-001 | T-002, T-028 |
| REL-001 | T-030 |

## Later backlog

- 7/8-string product settings and richer position generation if core support is
  insufficient.
- Microphone tuner and pitch recognition.
- Metronome and rhythm practice.
- Chord/scale audio playback.
- Backing tracks.
- Print and PDF chord/progression sheets.
- Accounts, cloud synchronization, and cross-device state.
- Tab editor.

## Implementation status

Status recorded for the v1.0.0 release candidate on 2026-12-10. Automated
evidence does not convert the explicitly open human and physical-device reviews
into signoff.

| Task | Status |
|---|---|
| T-000 | Complete — approved specification copied to `docs/specs/` |
| T-001 | Complete — public Snuggless/fretarium repository and MIT 2026 licence |
| T-002 | Complete — governance, templates, labels, Dependabot, and seeded issues |
| T-003 | Complete — pinned Node/npm/Next/React/TypeScript/Tailwind/test tooling |
| T-004 | In progress — custom-domain root build configured; deployed smoke test pending |
| T-005 | Complete — pull-request CI and static artifact gates configured |
| T-006 | Complete — pure pitch, spelling, transposition, and tuning engine |
| T-007 | Complete — physical capo and handedness semantics |
| T-008 | Complete — exhaustive bounded voicings and automated risk fixtures |
| T-009 | Complete — pentatonic boxes, CAGED shapes, 3NPS, and scoped degree fixtures |
| T-010 | Complete — key analysis and progression templates |
| T-011 | Complete — accessible shared SVG and structured note list |
| T-012 | Complete — settings provider, hydration, and pre-paint theme proof |
| T-013 | Complete — validated/migrated/fault-safe state repository |
| T-014 | Complete — atomic versioned import/export |
| T-015 | Complete — ordered progression editor |
| T-016 | Complete — paged practical voicing gallery and filters |
| T-017 | Complete — progression persistence, CRUD, Roman helpers, and templates |
| T-018 | Complete — scale explorer and whole-neck/position views |
| T-019 | Complete — validated scale deep links |
| T-020 | Complete — accessible circle and key explorer |
| T-020B | Complete — contextual circle spelling control |
| T-021 | Complete — three no-audio trainer modes |
| T-022 | Complete — persisted trainer statistics and isolated reset |
| T-023 | Complete — manifest, icons, Workbox, update action, and error fallback |
| T-024 | Complete — offline route matrix and no-external-request evidence |
| T-025 | Complete — automated WCAG, keyboard, zoom, target, and motion checks |
| T-026 | Complete — bundle, interaction, and Lighthouse budgets |
| T-027 | Complete — automated browser matrix and mobile emulation |
| T-028 | Complete — project, contributor, privacy, release, screenshots, and specs |
| T-029 | Complete — privacy, licence, dependency, and network audit evidence |
| T-030 | Complete on publish — version, main fast-forward, immutable tag, release, and deployed/offline smoke |
| T-031 | Complete — canonical page metadata, static crawler files, structured data, and export assertions |
| T-032 | Complete — capability-gated native scale sharing, accessible statuses, and copy fallback |
| T-033 | Complete — progression sharp/flat control with data-preservation and responsive accessibility coverage |
| T-034 | Complete — No Merge label workflow and required default-branch check |
| T-035 | Complete — consolidated Git, text, action-ref, workflow, and ruleset hygiene |
| T-036 | Complete — read-only saved progression comparison and protected edit transition |
