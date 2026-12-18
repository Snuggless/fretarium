---
post_title: "Fretarium v1 requirements"
author1: "Snuggless"
post_slug: "fretarium-v1-requirements"
microsoft_alias: "n/a"
featured_image: ""
categories:
  - "software"
tags:
  - "requirements"
  - "ears"
  - "guitar"
ai_note: "Drafted with GitHub Copilot from the approved planning brief."
summary: "EARS requirements, scope, edge cases, and confidence for Fretarium v1."
post_date: "2026-12-10"
---

## Status and intent

This document defines Fretarium v1 for a later implementation task. It is a
plan, not a repository or an implementation. The approved name is
**Fretarium**, owned publicly under `Snuggless`.

Fretarium is a mobile-first, privacy-first guitar learning and theory
application. It generates music-theory results in the browser, exports
statically to GitHub Pages, and stores user data only in the current browser.

## Scope decisions

| Area | v1 decision |
|---|---|
| Product identity | Fretarium; repository `Snuggless/fretarium` |
| Instrument support | Six-string guitar; renderer internals remain data-driven |
| Hosting | GitHub Pages at `https://fretarium.com/`; explicit `/fretarium` sub-path builds remain supported |
| Backend | None; static export and browser state only |
| Audio | None; no microphone, playback, tuner, metronome, or recording |
| i18n | Out of scope; all UI strings are centralized for later extraction |
| Accounts and sync | Out of scope |
| 7/8-string guitar | Later backlog unless a no-UI core representation proves trivial |

The phrases "all playable voicings" and "position" have deliberately constrained
meanings in the requirements below. Those constraints are part of the plan and
make otherwise unbounded requests testable.

## User stories

| ID | User story |
|---|---|
| US-001 | As a guitarist, I want notes, chords, and scales adapted to my tuning and capo so displayed pitches match my instrument. |
| US-002 | As a songwriter, I want to build, compare, and save chord progressions so I can resume a practice or writing session. |
| US-003 | As a learner, I want scale boxes and whole-neck views so I can understand how patterns connect. |
| US-004 | As a learner, I want configurable note quizzes with local progress so I can practice without an account. |
| US-005 | As a musician, I want to explore keys and their diatonic chords so I can move among related theory views. |
| US-006 | As a mobile guitarist, I want an offline PWA and accessible diagrams so the app remains useful at the instrument. |
| US-007 | As a privacy-conscious user, I want control of my browser data and no runtime tracking so my practice data stays mine. |
| US-008 | As a contributor, I want documented standards and automated checks so I can improve the project safely. |
| US-009 | As a guitarist looking for fretboard theory tools, I want clear search previews and crawlable public pages so I can discover Fretarium. |

## EARS requirements

### Identity and open-source governance

| ID | EARS requirement | Traces to | Verification |
|---|---|---|---|
| BRD-001 | THE SYSTEM SHALL use Fretarium as its product name and `fretarium` as its repository slug. | US-008 | Repository/config inspection |
| OSS-001 | THE SYSTEM SHALL be hosted as a public `Snuggless/fretarium` repository. | US-008 | GitHub settings review |
| OSS-002 | THE SYSTEM SHALL include an MIT `LICENSE` naming the creation year 2026 and copyright holder Snuggless. | US-008 | File inspection |
| OSS-003 | THE SYSTEM SHALL include README, CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, and CHANGELOG documents. | US-008 | File inspection |
| OSS-004 | WHEN a contributor opens an issue or pull request, THE SYSTEM SHALL offer bug, feature, and pull-request templates. | US-008 | GitHub template test |
| OSS-005 | THE SYSTEM SHALL include CODEOWNERS and Dependabot configuration for npm and GitHub Actions. | US-008 | Config inspection |
| OSS-006 | THE SYSTEM SHALL include EditorConfig, ESLint, Prettier, gitignore, Node-version, and npm-engine configuration. | US-008 | Fresh-clone quality check |
| OSS-007 | THE SYSTEM SHALL define and document npm scripts for lint, type checking, unit tests, e2e tests, static build, and preview. | US-008 | `npm run` script review |
| OSS-008 | THE SYSTEM SHALL provide contribution labels, issue-label descriptions, and seeded `good first issue` work. | US-008 | Issue-label inspection |
| OSS-009 | IF a third-party font, icon, dataset, or other distributable asset is used, THEN THE SYSTEM SHALL include compatible licensing and attribution. | US-008 | License audit |
| OSS-010 | THE SYSTEM SHALL prohibit copied proprietary chord charts or voicing datasets in source control and documentation. | US-008 | Review and source audit |
| OSS-011 | THE SYSTEM SHALL document repository health, live deployment, licensing, and visual identity at the top of README. | US-008 | Documentation and asset-link review |
| OSS-012 | WHEN a change targets the default branch, THE SYSTEM SHALL require a pull request and one approving review before merge. | US-008 | Ruleset inspection and protected-merge test |
| OSS-013 | WHILE branch protection is active, THE SYSTEM SHALL block force pushes and deletion, resolve review conversations, dismiss stale approvals, and require required checks. | US-008 | Ruleset inspection |
| OSS-014 | THE SYSTEM SHALL provide an exact `No Merge` repository label with a conspicuous color and description that it blocks merging until removed. | US-008 | Label metadata inspection |
| OSS-015 | WHEN a pull request carries the `No Merge` label, THE SYSTEM SHALL fail a clearly named merge-block check; WHEN that label is added or removed, THE SYSTEM SHALL rerun the check for the current pull-request head. | US-008 | Pull-request label transition test without a new commit |
| OSS-016 | WHILE branch protection is active, THE SYSTEM SHALL require the `no-merge` check alongside the `quality` check before merge. | US-008 | Committed and live ruleset inspection |
| OSS-017 | THE SYSTEM SHALL document how maintainers apply, remove, verify, and preserve the `No Merge` merge block. | US-008 | Contributor documentation review |
| OSS-018 | WHEN repository hygiene is checked, THE SYSTEM SHALL audit Git-tracked index blobs while excluding untracked and ignored generated output. | US-008 | Fresh-checkout positive and ignored-output fixture |
| OSS-019 | IF a tracked entry uses an unreviewed path or mode, invalid UTF-8, a BOM, CRLF, or a missing final newline, THEN THE SYSTEM SHALL reject the repository hygiene check with a visible diagnostic. | US-008 | Negative checker fixture matrix |
| OSS-020 | WHEN a non-local GitHub Actions `uses:` reference is evaluated, THE SYSTEM SHALL accept it only when its ref is a full lowercase 40-character commit SHA. | US-008 | Workflow policy fixtures and workflow audit |
| OSS-021 | WHEN a change targets the default branch, THE SYSTEM SHALL require the atomic `quality`, label-aware `no-merge`, and `hygiene` checks before merge. | US-008 | Ruleset inspection and protected-merge test |

### Application and static-delivery architecture

| ID | EARS requirement | Traces to | Verification |
|---|---|---|---|
| ARC-001 | THE SYSTEM SHALL use a current stable Next.js App Router release, React, strict TypeScript, Tailwind CSS, and npm. | US-008 | Build and config inspection |
| ARC-002 | THE SYSTEM SHALL pin the supported Node/npm toolchain and use a committed npm lockfile. | US-008 | Reproducible install |
| ARC-003 | THE SYSTEM SHALL keep all music-theory behavior in a framework-free `lib/theory` module with no React or browser imports. | US-001, US-008 | Dependency and unit-test inspection |
| ARC-004 | THE SYSTEM SHALL build with `output: 'export'`, `trailingSlash: true`, and `images.unoptimized: true`. | US-006, US-008 | Exported-tree inspection |
| ARC-005 | THE SYSTEM SHALL derive `basePath` and `assetPrefix` from a build-time environment variable and SHALL use an empty base path for the production custom-domain root; explicit sub-path builds SHALL remain supported. | US-006, US-008 | Build at root and sub-path |
| ARC-006 | THE SYSTEM SHALL not contain route handlers, middleware, server actions, ISR, rewrites, redirects, or request-time rendering. | US-006, US-008 | Static analysis and export |
| ARC-007 | WHEN the exported site is served below a non-root path, THE SYSTEM SHALL resolve pages, assets, the manifest, and service worker below that path. | US-006 | Sub-path e2e test |
| ARC-008 | THE SYSTEM SHALL include a `.nojekyll` marker in the exported Pages artifact. | US-008 | Artifact inspection |
| ARC-009 | THE SYSTEM SHALL use Vitest and Testing Library for unit/component tests and Playwright for end-to-end tests. | US-008 | Test runs |
| ARC-010 | WHEN a pull request is opened or updated, THE SYSTEM SHALL run lint, strict type checking, unit tests, static export, and Playwright checks. | US-008 | CI workflow test |
| ARC-011 | WHEN `main` is updated, THE SYSTEM SHALL deploy the static export to GitHub Pages with official Pages actions. | US-006, US-008 | Deploy workflow and smoke test |
| ARC-012 | BEFORE feature work depends on Pages routing, THE SYSTEM SHALL deploy a static hello-world page at the custom-domain root and prove route and asset loading; explicit sub-path builds SHALL also be validated. | US-006, US-008 | First-deploy acceptance test |
| ARC-013 | WHEN a pull request changes dependencies, THE SYSTEM SHALL reject newly introduced high-severity vulnerabilities and GPL/AGPL licenses. | US-008 | Dependency-review action and fixture test |

### Search discoverability

| ID | EARS requirement | Traces to | Verification |
|---|---|---|---|
| SEO-001 | WHEN a public route is intended for search indexing, THE SYSTEM SHALL emit a unique descriptive HTML title, page-specific meta description, and canonical HTTPS URL in its initial static HTML. | US-009 | Static HTML inspection |
| SEO-002 | THE SYSTEM SHALL publish a sitemap containing only canonical, indexable public routes at `https://fretarium.com/sitemap.xml`. | US-009 | Sitemap and static-export inspection |
| SEO-003 | WHEN a crawler requests `https://fretarium.com/robots.txt`, THE SYSTEM SHALL allow public-page crawling and advertise the sitemap without blocking access to noindex directives. | US-009 | Robots and static-export inspection |
| SEO-004 | THE SYSTEM SHALL provide consistent Open Graph and X summary metadata on its routes and `WebSite` structured data on the canonical home page. | US-009 | Static HTML and structured-data inspection |
| SEO-005 | WHEN a route is a utility surface not intended for search, THE SYSTEM SHALL emit a `noindex` directive and omit the route from the sitemap. | US-009 | Static HTML and sitemap inspection |

### Notes, tuning, and fretboard

| ID | EARS requirement | Traces to | Verification |
|---|---|---|---|
| THY-001 | THE SYSTEM SHALL represent pitches as twelve pitch classes while retaining optional octave and spelling information. | US-001 | Theory unit tests |
| THY-002 | WHEN a sharps or flats preference is active, THE SYSTEM SHALL consistently spell notes and chord/scale labels using that preference where musically valid. | US-001 | Parameterized unit tests |
| THY-003 | THE SYSTEM SHALL calculate semitone intervals, transposition, enharmonic equivalents, and note-at-fret results without UI dependencies. | US-001 | Theory unit and property tests |
| THY-004 | THE SYSTEM SHALL support Standard, Drop D, DADGAD, Open G, Open D, half-step-down, and custom six-string tunings. | US-001 | Theory and settings tests |
| THY-005 | WHEN capo position `c` is set, THE SYSTEM SHALL sound capo-open strings `c` semitones above their tuning, reject playable positions below `c`, and display physical fret numbers without adding the capo twice. | US-001 | Golden capo tests |
| THY-006 | WHEN left-handed mode is active, THE SYSTEM SHALL mirror visual string order without changing pitch or fingering calculations. | US-001, US-006 | Component snapshots and visual e2e |
| FRT-001 | THE SYSTEM SHALL render a shared accessible SVG fretboard for chords, scales, and the trainer. | US-001, US-003, US-004 | Component integration tests |
| FRT-002 | WHEN a fret range is configured, THE SYSTEM SHALL render only that range and its selected note markers. | US-001, US-003 | Component tests |
| FRT-003 | THE SYSTEM SHALL render root notes distinctly with shape and text in addition to colour. | US-001, US-003, US-006 | Visual and accessibility tests |
| FRT-004 | WHERE the core renderer receives a string array, THE SYSTEM SHALL render all supplied strings without hard-coded six-string geometry. | US-001, US-008 | Renderer unit tests |
| FRT-005 | THE SYSTEM SHALL expose a structured, screen-reader-readable note list equivalent to each fretboard diagram. | US-001, US-006 | Axe and screen-reader review |
| FRT-006 | WHEN handedness, tuning, capo, or display settings change, THE SYSTEM SHALL update every active fretboard from the same application state. | US-001 | Integration test |

### Chords and progressions

| ID | EARS requirement | Traces to | Verification |
|---|---|---|---|
| CHD-001 | THE SYSTEM SHALL allow root selection from twelve pitch classes and the chord qualities maj, min, 5, 7, maj7, m7, dim, dim7, m7b5, aug, sus2, sus4, add9, 6, m6, 9, maj9, and m9. | US-002 | Component test |
| CHD-002 | THE SYSTEM SHALL allow the user to append, reorder, replace, and remove chords in an ordered progression. | US-002 | E2e progression test |
| CHD-003 | WHEN active tuning and capo are known, THE SYSTEM SHALL generate chord voicings algorithmically from the chord's authored interval formula. | US-002 | Theory tests and source review |
| CHD-004 | THE SYSTEM SHALL treat a candidate as playable only when it uses frets 0-24, sounds at least three strings, matches only chord tones, contains the root, covers required quality tones, and uses no more than four fingers. | US-002 | Golden and negative tests |
| CHD-005 | THE SYSTEM SHALL treat a candidate as playable only when its non-open frets span no more than four frets and a monotonic fingering or valid partial/full barre assignment exists. | US-002 | Fingering solver tests |
| CHD-006 | THE SYSTEM SHALL describe each accepted voicing with string-by-string fret or mute values, open strings, finger assignment, barre, base fret, and physical fret span. | US-002 | Model and UI tests |
| CHD-007 | THE SYSTEM SHALL deduplicate structurally identical voicings and return all remaining voicings accepted by CHD-004 and CHD-005. | US-002 | Generator property test |
| CHD-008 | THE SYSTEM SHALL order voicings by deterministic difficulty score and then by lowest physical fret. | US-002 | Stable-order unit test |
| CHD-009 | WHEN filters change, THE SYSTEM SHALL filter voicings by open strings, barre, neck region, or computed difficulty without recalculating chord identity. | US-002 | Component test |
| CHD-010 | IF no playable voicing satisfies a chord, tuning, capo, and filter combination, THEN THE SYSTEM SHALL show an explicit no-results state and available recovery actions. | US-002 | Negative e2e test |
| CHD-011 | THE SYSTEM SHALL permit one voicing to be selected for each progression chord and SHALL preserve that selection through reopen. | US-002 | Persistence e2e |
| CHD-012 | THE SYSTEM SHALL allow saved progressions to be named, listed, renamed, reordered, deleted, and reopened. | US-002 | CRUD e2e |
| CHD-013 | WHEN a key is set, THE SYSTEM SHALL display a Roman-numeral interpretation of each progression chord in that key. | US-002, US-005 | Theory integration test |
| CHD-014 | WHEN a supported common template is selected, THE SYSTEM SHALL fill a progression with I-V-vi-IV, ii-V-I, or 12-bar blues chords in the selected key. | US-002, US-005 | Parameterized e2e |
| CHD-015 | THE SYSTEM SHALL not rely on an imported or copied chord-shape dataset for generated voicings. | US-008 | Source and dependency audit |
| CHD-016 | WHEN sharp or flat spelling is selected in the progression builder, THE SYSTEM SHALL display the corresponding enharmonic spelling consistently in root options and progression chord labels while leaving natural note names unchanged. | US-002 | Component and e2e spelling tests |
| CHD-017 | WHEN the progression spelling preference changes, THE SYSTEM SHALL preserve chord pitch classes, qualities, selected voicings, saved progression records, and chord order. | US-002, US-007 | Persistence and mutation tests |
| CHD-018 | THE SYSTEM SHALL expose progression spelling as a keyboard-operable control with an accessible name and current-state indication, persist it in the existing versioned state envelope, and keep it usable offline at 320 CSS pixels and 200% zoom. | US-002, US-006, US-007 | Keyboard, Axe, persistence, and responsive e2e |
| CHD-019 | WHEN a saved progression is viewed, THE SYSTEM SHALL show its chords in saved order with their positions and selected voicing details or an explicit no-selection or unavailable state, without changing the saved record or working progression. | US-002, US-006, US-007 | Component and persistence e2e |
| CHD-020 | WHEN a saved voicing is displayed, THE SYSTEM SHALL resolve it using the progression's saved tuning and capo and disclose differences from current instrument settings. | US-002 | Context and mismatch tests |
| CHD-021 | WHEN the user chooses to edit a saved progression while the working progression has unsaved changes, THE SYSTEM SHALL request confirmation before replacing the working progression. | US-002 | Component and keyboard e2e |
| CHD-022 | THE SYSTEM SHALL display compact saved progression diagrams side by side where space permits, provide access to their voicing details, and reflow them without page overflow at 320 CSS pixels and 200% zoom. | US-002, US-006 | Responsive and accessibility e2e |

### Scales and positions

| ID | EARS requirement | Traces to | Verification |
|---|---|---|---|
| SCA-001 | THE SYSTEM SHALL offer major, natural minor, harmonic minor, melodic minor, major pentatonic, minor pentatonic, major blues, minor blues, Ionian, Dorian, Phrygian, Lydian, Mixolydian, Aeolian, Locrian, whole tone, and harmonic major scales. | US-003 | Definition test |
| SCA-002 | THE SYSTEM SHALL allow any of twelve roots with sharp or flat spelling and SHALL expose a short scale description. | US-003 | UI and theory tests |
| SCA-003 | THE SYSTEM SHALL provide whole-neck and explicitly named pattern-position scale views. | US-003 | E2e view switch |
| SCA-004 | WHEN a pentatonic or blues scale is shown, THE SYSTEM SHALL number five positions using the five parent pentatonic degrees as anchors and SHALL select each documented box independently of its anchor. | US-003 | Position unit tests |
| SCA-005 | WHEN a seven-note major scale or mode is shown in 3NPS, THE SYSTEM SHALL provide seven tonic-first patterns beginning on successive selected-scale degrees, wrap octave occurrences inside one playable family, and identify that numbering convention in text. | US-003 | 3NPS golden-position and naming tests |
| SCA-006 | WHEN a numbered 3NPS pattern is shown, THE SYSTEM SHALL identify the selected tonic as position 1 and SHALL choose later degree anchors by playable octave wrapping rather than monotonic interval addition. | US-003 | Cross-tuning and octave-wrap tests |
| SCA-007 | WHEN A minor pentatonic is selected in standard tuning with capo 0, THE SYSTEM SHALL show position 1 at frets 5-8 with C, D, E, G, and A as its scale pitch classes. | US-003 | Golden acceptance test |
| SCA-008 | THE SYSTEM SHALL offer note-name, interval, and scale-degree labels and SHALL allow root highlighting and non-scale notes to be shown or hidden. | US-003 | Component tests |
| SCA-009 | WHEN tuning, capo, handedness, or spelling changes, THE SYSTEM SHALL recalculate all scale notes and positions from the shared theory state. | US-003 | Integration test |
| SCA-010 | THE SYSTEM SHALL encode the active scale, root, view, position, and supported display settings in a shareable client-readable URL. | US-003, US-005 | Deep-link e2e |
| SCA-011 | IF a scale deep link contains invalid or unsupported values, THEN THE SYSTEM SHALL use documented defaults and display a visible, dismissible validation message. | US-003 | Invalid-link e2e |
| SCA-012 | WHEN A major pentatonic is selected in standard tuning with capo 0, THE SYSTEM SHALL show position 1 at frets 4-7 while retaining the low-string A anchor at fret 5. | US-003 | Golden acceptance test |
| SCA-013 | WHEN a pentatonic position is unclipped in standard tuning, THE SYSTEM SHALL use the authored five-box cycle with two parent-pentatonic locations per string; the major second box and minor third box SHALL span five frets while the other boxes span four frets. Blues positions SHALL preserve the parent geometry while adding in-window blue notes. | US-003 | Per-string geometry matrix |
| SCA-014 | WHEN a pentatonic requested window crosses a capo or neck boundary, THE SYSTEM SHALL report the requested and physical ranges; IF it has no playable intersection, THEN THE SYSTEM SHALL omit it instead of collapsing multiple positions onto one displayed range. | US-003 | Clipping and uniqueness tests |
| SCA-015 | THE SYSTEM SHALL NOT expose the former fixed five-fret degree-window system for seven-note scales; degree positions SHALL remain scoped to six-note scales and SHALL stay separate from pentatonic/blues geometry. | US-003 | Degree-system scope and five-box regression tests |
| SCA-016 | WHEN a scale pattern is displayed or shared, THE SYSTEM SHALL identify the position system, pattern, selected tonic, low-string or shape anchor, hand path including any upper-string shift, and actual physical fret span; marker labels SHALL describe pitch geometry rather than finger assignments. | US-003 | UI, structured-list, and URL tests |
| SCA-017 | WHEN a 3NPS pattern is generated, THE SYSTEM SHALL select the exact three scale locations per string from consecutive degrees and SHALL NOT derive the pattern by filtering every note through one rectangular fret window. | US-003 | Per-string golden and negative fixtures |
| SCA-018 | WHEN a mode is displayed, THE SYSTEM SHALL expose its selected tonic and degree independently from its parent major key and equivalent parent 3NPS position. | US-003, US-005 | Modal-equivalence tests |
| SCA-019 | WHERE a CAGED view is supported, THE SYSTEM SHALL use stable `C`, `A`, `G`, `E`, and `D` shape identifiers and SHALL NOT reuse 3NPS numeric positions as universal shape names. | US-003 | CAGED identity tests |
| SCA-020 | IF CAGED geometry is requested for an incompatible tuning or scale family, THEN THE SYSTEM SHALL explain the unsupported combination and SHALL NOT display a shifted approximation. | US-003 | Tuning compatibility tests |
| SCA-021 | WHEN a new position link is serialized, THE SYSTEM SHALL include an explicit version, system, and pattern; WHEN a removed seven-note legacy or transitional link is parsed, THE SYSTEM SHALL migrate it visibly and SHALL NOT execute removed geometry. | US-003 | Deep-link migration matrix |
| SCA-022 | WHEN a seven-note major scale or mode uses the default CAGED system, THE SYSTEM SHALL select each documented hand position as an authored per-string pattern, including F-sharp major shapes at physical starts 1, 4, 6, 8, and 10. | US-003 | F-sharp major per-string golden fixture |

### Native deep-link sharing (post-v1)

| ID | EARS requirement | Traces to | Verification |
|---|---|---|---|
| SHR-001 | WHEN the Web Share API supports the proposed payload, THE SYSTEM SHALL expose a Share action beside the scale deep link's Copy link action. | US-003, US-006 | Component and browser capability matrix |
| SHR-002 | WHEN a user activates Share, THE SYSTEM SHALL invoke the browser share operation with a localized title, concise description, and the current absolute validation-safe scale URL. | US-003, US-006 | Exact-payload unit test and Playwright stub |
| SHR-003 | THE SYSTEM SHALL limit the share payload to route state represented by the validated deep link and SHALL NOT include the persisted state envelope, tuning catalogue, saved progressions, or other local-only data. | US-007 | Source and payload review |
| SHR-004 | IF `navigator.share` is unavailable or `navigator.canShare` rejects the proposed payload, THEN THE SYSTEM SHALL hide the Share action and preserve a functional Copy link fallback. | US-006 | Unsupported-capability e2e |
| SHR-005 | WHEN the share operation rejects with cancellation, THE SYSTEM SHALL treat it as a non-error; IF it rejects for another reason, THEN THE SYSTEM SHALL show actionable recovery text and preserve Copy link. | US-006, US-007 | Cancellation and failure fixtures |
| SHR-006 | THE SYSTEM SHALL announce pending, completed, cancelled, and failed share states accessibly and SHALL NOT report completion until the share promise resolves. | US-006 | Component and Axe checks |
| SHR-007 | THE SYSTEM SHALL preserve static export, Pages base paths, secure-context behavior, offline use, same-origin operation, and the privacy boundary without external sharing services or runtime requests. | US-006, US-007 | Static export, base-path, offline, and network audit |

### Note trainer

| ID | EARS requirement | Traces to | Verification |
|---|---|---|---|
| TRN-001 | THE SYSTEM SHALL provide find-note-on-string, name-highlighted-note, and find-all-instances practice modes. | US-004 | E2e mode tests |
| TRN-002 | THE SYSTEM SHALL allow quiz configuration by selected strings, fret range, and accidental policy. | US-004 | Component tests |
| TRN-003 | WHEN an answer is submitted, THE SYSTEM SHALL distinguish the selected answer from the correct answer with text and shape, not colour alone. | US-004, US-006 | Accessibility e2e |
| TRN-004 | THE SYSTEM SHALL calculate and display score, current streak, best streak, attempts, and correct-answer rate for a practice session. | US-004 | Unit and e2e tests |
| TRN-005 | THE SYSTEM SHALL persist cumulative trainer progress in local browser storage without an account. | US-004, US-007 | Persistence tests |
| TRN-006 | THE SYSTEM SHALL make the quiz fully operable without audio or a microphone. | US-004, US-006 | Keyboard-only e2e |
| TRN-007 | WHEN the user requests a progress reset, THE SYSTEM SHALL require confirmation and remove only trainer statistics. | US-004, US-007 | Destructive-action e2e |

### Circle of fifths and key explorer

| ID | EARS requirement | Traces to | Verification |
|---|---|---|---|
| KEY-001 | THE SYSTEM SHALL render an interactive circle of fifths with the twelve major keys and their relative minor keys. | US-005 | Component test |
| KEY-002 | WHEN a key is selected, THE SYSTEM SHALL show its key signature and diatonic triads with Roman numerals. | US-005 | Theory golden test |
| KEY-003 | WHEN a key is selected, THE SYSTEM SHALL show the relative major or minor key. | US-005 | Parameterized test |
| KEY-004 | THE SYSTEM SHALL provide links from a selected key to the corresponding chord-template and scale views. | US-002, US-005 | Navigation e2e |
| KEY-005 | THE SYSTEM SHALL apply the active sharp/flat preference consistently within the circle, except where an established key signature requires fixed spelling. | US-005 | Spelling tests |
| KEY-006 | WHEN a key is selected, THE SYSTEM SHALL keep its note, mode, and relative-key labels at WCAG 2.2 AA contrast in light and dark themes, distinguish selection without colour alone, and keep keyboard focus independently visible. | US-005, US-006 | Theme, contrast, keyboard, and responsive e2e |
| KEY-007 | WHEN the circle spelling choice changes, THE SYSTEM SHALL preserve the selected pitch class, key mode, circle position, relative relationship, and destination behavior while changing only the spelling presentation. | US-005 | Live component switching test |
| KEY-008 | WHEN a user follows a scale or progression destination from the circle, THE SYSTEM SHALL preserve the chosen sharp/flat spelling context in the destination selection. | US-002, US-005 | Destination navigation e2e |
| KEY-009 | THE SYSTEM SHALL initialize circle spelling from the active global preference, SHALL keep later circle-only changes local to the circle workflow without persisting or changing the global setting, and SHALL expose the choice with an accessible name and active-state indication by keyboard and offline at 320 CSS pixels and 200% zoom. | US-005, US-006, US-007 | Keyboard, Axe, isolation, offline, and responsive e2e |

### Settings and browser persistence

| ID | EARS requirement | Traces to | Verification |
|---|---|---|---|
| DAT-001 | THE SYSTEM SHALL provide global tuning, capo, handedness, accidental, and theme settings. | US-001, US-007 | Settings e2e |
| DAT-002 | THE SYSTEM SHALL persist app data only in `localStorage` under the `fretarium:state` namespace with an explicit schema version. | US-002, US-004, US-007 | Storage inspection |
| DAT-003 | WHEN stored data is read, THE SYSTEM SHALL validate its complete shape and SHALL migrate known older schema versions in pure code. | US-007 | Migration and malformed-data tests |
| DAT-004 | WHEN persisted data is loaded, THE SYSTEM SHALL prevent browser-only values from creating SSR/client hydration mismatches. | US-006, US-007 | Console and hydration e2e |
| DAT-005 | IF storage is unavailable, denied, full, or throws, THEN THE SYSTEM SHALL keep the app usable for the current session and display a visible persistence warning. | US-007 | Browser fault-injection tests |
| DAT-006 | WHEN export is requested, THE SYSTEM SHALL download validated app data as versioned JSON. | US-007 | Download schema test |
| DAT-007 | WHEN import is attempted, THE SYSTEM SHALL validate size, schema, version, and every record before replacing any current data. | US-007 | Valid/invalid import matrix |
| DAT-008 | IF an import is invalid, THEN THE SYSTEM SHALL report path-specific validation errors and preserve existing data. | US-007 | Negative import test |
| DAT-009 | THE SYSTEM SHALL state on the settings page and in README that saved data exists only in this browser and is not synchronized. | US-007 | Content inspection |
| THM-001 | THE SYSTEM SHALL offer dark, light, and system-following themes. | US-006 | Theme tests |
| THM-002 | WHEN a theme is restored, THE SYSTEM SHALL apply it before first paint and SHALL not flash the wrong theme. | US-006 | Playwright visual/timing test |

### PWA and offline behavior

| ID | EARS requirement | Traces to | Verification |
|---|---|---|---|
| PWA-001 | THE SYSTEM SHALL publish an installable web manifest whose `start_url`, `scope`, and icons use the configured base path. | US-006 | Manifest and installability test |
| PWA-002 | THE SYSTEM SHALL register a same-origin service worker at `<basePath>/sw.js` with scope `<basePath>/`. | US-006 | Browser registration test |
| PWA-003 | WHEN the user has completed the first online load, THE SYSTEM SHALL provide all v1 routes and required assets offline after installation of the active service worker. | US-006 | Offline Playwright test |
| PWA-004 | WHEN a newer service worker is waiting, THE SYSTEM SHALL offer an update action and reload only after the user selects it. | US-006 | Workbox update simulation |
| PWA-005 | IF service-worker registration or update fails, THEN THE SYSTEM SHALL keep online use available and display a visible offline-capability warning. | US-006 | Fault-injection test |
| PWA-006 | THE SYSTEM SHALL not use push notifications, background sync, remote precache sources, or third-party runtime endpoints for PWA behavior. | US-007 | Network and source audit |

### Accessibility, responsiveness, and performance

| ID | EARS requirement | Traces to | Verification |
|---|---|---|---|
| A11Y-001 | THE SYSTEM SHALL meet WCAG 2.2 AA for all v1 routes and interactive states. | US-006 | Automated and manual audit |
| A11Y-002 | THE SYSTEM SHALL make every control operable by keyboard with a visible focus indicator. | US-006 | Keyboard e2e |
| A11Y-003 | THE SYSTEM SHALL provide accessible names, descriptions, and an equivalent structured note list for every fretboard diagram. | US-006 | Axe and screen-reader test |
| A11Y-004 | THE SYSTEM SHALL use text, labels, patterns, or shapes in addition to colour for note, state, and correctness signals. | US-006 | Visual/accessibility review |
| A11Y-005 | THE SYSTEM SHALL respect reduced-motion preference by disabling nonessential animation and transitions. | US-006 | Emulated-media e2e |
| UX-001 | THE SYSTEM SHALL remain usable at a 320 CSS-pixel viewport without horizontal page overflow. | US-006 | Mobile viewport e2e |
| UX-002 | THE SYSTEM SHALL provide at least 44-by-44 CSS-pixel pointer targets for primary mobile controls. | US-006 | Visual and DOM measurement |
| UX-003 | WHEN a fretboard exceeds available width, THE SYSTEM SHALL provide contained horizontal scrolling or zoom without causing page overflow. | US-006 | Mobile e2e |
| PERF-001 | THE SYSTEM SHALL lazy-load non-home feature code and keep initial route JavaScript at or below 250 kB compressed. | US-006 | Bundle budget check |
| PERF-002 | THE SYSTEM SHALL score at least 90 for Lighthouse Performance, Accessibility, Best Practices, and SEO on the deployed release candidate at mobile settings. | US-006, US-008 | Lighthouse CI report |
| PERF-003 | THE SYSTEM SHALL meet LCP at or below 2.5 seconds, INP at or below 200 ms, and CLS at or below 0.1 on the documented test profile. | US-006 | Lighthouse and browser metrics |
| PERF-004 | WHEN the Playwright end-to-end matrix runs in CI, THE SYSTEM SHALL finish unrelated functional browser work before running the INP benchmark, and SHALL run the benchmark without concurrent Playwright tests on the same runner. | US-006, US-008 | Playwright project configuration and E2E scheduling evidence |
| BRS-001 | THE SYSTEM SHALL support the latest two major releases of Chrome, Edge, Firefox, iOS Safari, and Android Chrome. | US-006 | Browser test matrix |

### Privacy, resilience, and release

| ID | EARS requirement | Traces to | Verification |
|---|---|---|---|
| PRV-001 | THE SYSTEM SHALL send no analytics, cookies, telemetry, advertising, fingerprinting, or application-data requests. | US-007 | Runtime network audit |
| PRV-002 | THE SYSTEM SHALL make no external runtime requests for fonts, images, APIs, or data. | US-007 | Playwright request audit |
| PRV-003 | THE SYSTEM SHALL use locally bundled or system assets only and SHALL document the applicable licence for every non-original asset. | US-007, US-008 | Source and license audit |
| ERR-001 | IF a recoverable runtime error occurs, THEN THE SYSTEM SHALL show an actionable in-product message and SHALL preserve valid in-memory state where possible. | US-002, US-007 | Fault-injection tests |
| I18N-001 | THE SYSTEM SHALL centralize user-facing strings in a dedicated source module even though localization is out of scope for v1. | US-008 | Source inspection |
| DOC-001 | THE SYSTEM SHALL document purpose, live demo, screenshots, features, quick start, scripts, stack, roadmap, privacy, and MIT licence in README. | US-008 | Documentation review |
| REL-001 | THE SYSTEM SHALL publish v1.0.0 with semantic versioning, a dated changelog, tagged source, release notes, and a verified Pages URL. | US-008 | Release checklist |

## Edge-case matrix

| ID | Condition | Expected behavior |
|---|---|---|
| EC-001 | B-sharp or C-flat spelling crosses an octave | Pitch class is correct; display follows the key or preference and raises/lowers the displayed octave only when needed. |
| EC-002 | E-sharp or B-sharp is required by a key signature | The system does not simplify to F or C when correct key spelling requires the sharp. |
| EC-003 | A custom tuning contains duplicate pitches | Tuning is valid when each entry is syntactically valid; chord and scale calculations treat strings independently. |
| EC-004 | A custom tuning field is empty or outside the accepted note/octave range | Show a field error and retain the previous valid tuning. |
| EC-005 | Capo is greater than 0 and an algorithm proposes an open chord | A capo-open string sounds at the physical capo fret and the diagram identifies the capo. |
| EC-006 | A chord has no candidate within CHD-004/CHD-005 | Show the no-results state; do not fabricate a shape or relax constraints silently. |
| EC-007 | Barre candidates overlap an open or muted string | Only a fingering with a valid contiguous partial/full barre is accepted. |
| EC-008 | Many voicings exist | Render/paginate/virtualize the full sorted set without an arbitrary truncation. |
| EC-009 | Progression is empty | Saving is disabled with an explanation; existing saved progressions remain unchanged. |
| EC-010 | User deletes the selected progression | Confirm the action, remove only that record, and return to the progression list. |
| EC-011 | Standard tuning A minor pentatonic position 1 | Show physical frets 5-8 with a root anchor on low-string fret 5 and two scale locations per string. |
| EC-012 | A scale position window reaches fret 24 | Clip to 24, mark the clipped window, and do not create a 25th-fret marker. |
| EC-013 | URL values include unknown scale/root/view values | Use documented defaults and show a dismissible deep-link warning. |
| EC-014 | Trainer asks for all instances of a note | Treat every matching physical position in the configured range as required; duplicates are not alternate answers. |
| EC-015 | `localStorage` throws `SecurityError` | Continue with in-memory state and display export/persistence guidance. |
| EC-016 | `localStorage` throws quota exceeded | Keep the old persisted value, keep the new session state, and prompt export rather than claiming it saved. |
| EC-017 | Stored JSON is corrupt or has a future schema version | Do not overwrite it automatically; offer read-only failure details, export of recoverable raw text if safe, and reset confirmation. |
| EC-018 | Import is too large or includes unknown fields | Reject atomically with size/path validation errors and preserve current app data. |
| EC-019 | Service worker caches an old bundle after an update | Show the waiting update once; activate and reload only on explicit user action. |
| EC-020 | Offline request is for an uncached future route | Show an offline message and retain navigation to cached v1 routes. |
| EC-021 | Production GitHub Pages uses the custom-domain root | Root builds SHALL omit `/fretarium` from internal hrefs, assets, manifest URLs, icon URLs, and service-worker scope; explicit sub-path builds SHALL use their configured base path. |
| EC-022 | System theme changes while manual override is active | Manual override wins; system change has no visual effect. |
| EC-023 | Reduced motion is enabled | No nonessential transitions or animated quiz feedback are shown. |
| EC-024 | Viewport is narrow or zoom is 200% | Controls reflow, fretboard scrolling is contained, and no focused control is clipped. |
| EC-025 | Standard tuning A major pentatonic position 1 | Show physical frets 4-7 while retaining the low-string anchor at fret 5 and two scale locations per string. |
| EC-026 | A pentatonic requested box starts before the capo or ends beyond fret 24 | Show only the playable intersection and requested range; omit a position with no physical intersection rather than display a duplicate range. |
| EC-027 | A seven-note 3NPS family contains a lower-octave degree after position 1 | Wrap the anchor and select a complete per-string fingering; do not clip a monotonic high-fret window. |
| EC-028 | CAGED is requested in Drop D, DADGAD, or a representative custom tuning | Report that the shape system is unsupported for that tuning and retain access to supported systems. |
| EC-029 | A saved or shared seven-note link contains `position` without a current pattern-system marker, or names `degree-per-position` | Reset the pattern to CAGED C, show a removal notice, and serialize any newly copied link explicitly. |
| EC-030 | A selected circle key includes an accidental at 320 CSS pixels or 200% zoom | Keep the note and selected relative-key label readable without clipping, preserve the 44px target, and avoid page-level horizontal overflow. |
| EC-031 | Web Share is absent, or `canShare` returns false or throws for the scale payload | Do not render Share; keep the selectable URL and Copy link available. |
| EC-032 | The native share sheet is dismissed or rejects with `AbortError` | Announce cancellation without an error treatment and preserve Copy link. |
| EC-033 | Share rejects with permission, validation, in-progress, target, or transport failure | Announce actionable recovery text, preserve the selected deep link, and do not claim sharing completed. |
| EC-034 | The user activates Share again while a previous share operation is pending | Disable the duplicate action and make one active share request at a time. |
| EC-035 | The progression spelling preference changes with chords or a selected voicing present | Reproject visible root and chord labels only; retain the exact progression records, selected voicing IDs, qualities, and order. |

## Failure and privacy policy

Fretarium shall never claim success when persistence, import, installation, or
offline registration fails. Recoverable failures require a visible message and
a usable online/session fallback. Browser errors are not sent to a remote
service. Console diagnostics may be available in development but shall not
include saved progression names or other user content in production logs.

## Dependency and constraint graph

```mermaid
graph TD
  A[Static hello-world deploy] --> B[CI and Pages baseline]
  B --> C[Pure theory engine]
  C --> D[Shared fretboard]
  C --> E[Voicing generator]
  C --> F[Scale-position engine]
  D --> G[Chord UI]
  D --> H[Scale UI]
  D --> I[Trainer UI]
  J[Validated persistence and theme] --> G
  J --> H
  J --> I
  B --> K[PWA and service worker]
  G --> L[Accessibility and performance gate]
  H --> L
  I --> L
  K --> L
  L --> M[v1.0.0 release]
```

Key constraints are a framework-free theory boundary, no runtime backend, a
GitHub Pages sub-path, no runtime external requests, and browser-only storage.
The associated risks and mitigations are recorded in `design.md`.

## Confidence score

**84% (medium confidence).** The user flows, repository policy, privacy
boundary, and static platform are concrete. The score is not higher because
generated fingering quality, cross-tuning position geometry, static service
worker scope, and no-flash local persistence need focused implementation proof.
The plan handles that uncertainty with proof-of-concept gates before dependent
features rather than with assumed behavior.

## Open questions for approval

| ID | Question | Planned default |
|---|---|---|
| OQ-001 | Is 7/8-string support part of the first release? | No; six-string product UI only. |
| OQ-002 | Where should these specifications move once the repo exists? | `docs/specs/`. |
| OQ-003 | Are the four Lighthouse category thresholds 90+? | Yes. |
| OQ-004 | Is a custom domain in scope for v1? | Yes; use `https://fretarium.com/` as canonical. The legacy `snuggless.github.io/fretarium/` URL redirects to it. |

## Out of scope for v1

- Microphone tuner and pitch recognition
- Metronome and timing tools
- Audio playback for chords or scales
- Backing tracks
- Print or PDF chord sheets
- Accounts, cloud sync, or cross-device sharing of saved state
- Tab editor
- Product UI for 7/8-string instruments
