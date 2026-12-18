---
post_title: "Fretarium v1 technical design"
author1: "Snuggless"
post_slug: "fretarium-v1-technical-design"
microsoft_alias: "n/a"
featured_image: ""
categories:
  - "software"
tags:
  - "architecture"
  - "nextjs"
  - "guitar"
ai_note: "Drafted with GitHub Copilot from the approved planning brief."
summary: "Architecture, data contracts, algorithms, risks, and validation for Fretarium v1."
post_date: "2026-12-10"
---

## Design status

This document is a proposed implementation design for Fretarium. It contains
no application code and does not create the repository. Implementation requires
separate approval of this plan.

**Confidence: 84% (medium).** The plan uses explicit proof-of-concept gates
because generated fingering quality, scale-position geometry, service-worker
scope, and no-flash persistence cannot be established by type-level design
alone.

## Goals

- Keep music theory deterministic, pure, and independently testable.
- Provide one accessible fretboard renderer for all feature surfaces.
- Build a fully static GitHub Pages site with no application backend.
- Keep saved data and all runtime behavior local to the user's browser.
- Make the custom-domain root the production target and retain GitHub Pages
  sub-path support for explicit compatibility builds.
- Give contributors a small, documented module boundary and traceable tests.

## Non-goals

- Audio, microphone, metronome, recording, playback, or backing-track support.
- Accounts, cloud synchronization, collaboration, or cross-device state.
- Server routes, request-time rendering, and hosted databases.
- 7/8-string product settings in v1.
- Localization in v1; only source-string centralization is required.
- Copied chord-shape libraries or copyrighted chart collections.

## Planning-time toolchain baseline

The npm registry and Node release endpoint were checked on 2026-12-10. The first
implementation task shall verify compatibility again, update versions if a
security release exists, and lock the result in `package-lock.json`.

| Tool | Planning baseline | Use |
|---|---|---|
| Node.js | 26.15.0 LTS | `.nvmrc`, CI, local engines |
| npm | 12.2.3 | `packageManager`, lockfile |
| Next.js | 16.5.1 | Static App Router application |
| React | 19.3.1 | UI runtime |
| TypeScript | 7.0.2 | Strict application and tests |
| Tailwind CSS | 4.3.5 | Utility styling and design tokens |
| Vitest | 5.1.2 | Pure theory and component tests |
| Testing Library | 16.3.3 | User-oriented component tests |
| Playwright | 1.65.2 | Browser, mobile, and offline e2e |
| Workbox | 7.4.1 | Build-time precache and update lifecycle |
| Axe Playwright | 4.14.1 | Automated accessibility checks |
| ESLint / Prettier | 10.16.0 / 3.10.2 | Static checks and formatting |

## Architecture overview

```mermaid
graph LR
  U[User] --> P[Static Next.js pages]
  P --> R[React feature components]
  R --> F[Shared fretboard SVG]
  R --> S[Client state stores]
  R --> T[Framework-free lib/theory]
  S --> V[Validated browser repository]
  V --> LS[localStorage]
  B[Static build] --> O[out directory]
  O --> G[GitHub Pages]
  O --> W[Generated Workbox service worker]
  W --> C[Browser cache]
  C --> P
```

The browser UI is the composition layer. It calls pure theory functions and
updates validated local state. Nothing in `lib/theory` imports React, browser
APIs, URL APIs, storage, or service-worker APIs. Storage and URL adapters are
client-side infrastructure and expose typed results to the UI.

GitHub Pages receives only the `out` directory. There is no Next.js server and
no origin that can receive user progression or trainer data.

## Source organization

```text
app/
  layout.tsx
  page.tsx
  chords/page.tsx
  scales/page.tsx
  trainer/page.tsx
  circle/page.tsx
  settings/page.tsx
components/
  app/
  fretboard/
  chords/
  scales/
  trainer/
  key-explorer/
lib/
  theory/
    pitch.ts
    tuning.ts
    chords.ts
    voicings.ts
    scales.ts
    positions.ts
    keys.ts
  state/
  storage/
  pwa/
  strings/
scripts/
  finalize-static-export.mjs
public/
  icons/
tests/
  unit/
  e2e/
docs/specs/
  requirements.md
  design.md
  tasks.md
```

This layout is a design boundary rather than a requirement to create every file
on day one. Co-located component tests are allowed if the project convention
settles that way.

## Static Next.js and GitHub Pages design

### Configuration

The static configuration concept is:

```ts
const rawBasePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const basePath =
  rawBasePath === "/" ? "" : `/${rawBasePath.replace(/^\/|\/$/g, "")}`;

const nextConfig = {
  output: "export",
  basePath,
  assetPrefix: basePath,
  trailingSlash: true,
  images: { unoptimized: true },
} satisfies NextConfig;
```

The local environment and production custom-domain build use an empty base
path. The Pages workflow leaves `NEXT_PUBLIC_BASE_PATH` empty so assets and
routes resolve from `https://fretarium.com/`. Explicit `/fretarium` builds
remain available for sub-path compatibility checks. Every build-time helper
normalizes and validates this value; a runtime environment variable is not
supported because the exported files are immutable.

The design bans:

- Route handlers under `app/api`
- `middleware.ts`
- Server actions or server-only request APIs
- ISR, dynamic route parameters, rewrites, and redirects
- Next image optimization endpoints
- Runtime calls to a Next.js deployment

Route navigation uses Next.js `Link`. URLs for public files are produced by a
single `assetPath()` helper, not string concatenation spread across components.

### Pages export and deployment

The static build performs:

1. `next build` with `output: 'export'`.
2. Validation that root builds emit root-relative assets, and that optional
   `/fretarium` builds do not accidentally nest `out/fretarium` when the
   `basePath` is already reflected in emitted URL references.
3. Generation of a base-path-aware manifest and Workbox service worker inside
   `out`.
4. Verification that `out/.nojekyll` exists.
5. Verification that HTML and JavaScript contain no root-relative
   `/static`, `/_next`, `/icons`, or `/sw.js` references.
6. Upload of the entire `out` directory.

The PR CI workflow runs checkout, setup-node, dependency install, lint,
type-check, unit test with coverage, static build, static artifact validation,
dependency review, and Playwright. The `main` deploy workflow additionally uses
`actions/configure-pages`, `actions/upload-pages-artifact`, and
`actions/deploy-pages` with least-privilege permissions. A separate
dependency-free hygiene workflow runs on pull requests, pushes to `main`, and
manual dispatch. It audits Git index paths and modes, indexed text blobs, and
workflow action refs from one repository-owned Node script.

### Default-branch governance

The importable ruleset at `.github/rulesets/main-protection.json` targets the
default branch by ref name. It requires a pull request, one approving review,
resolved review conversations, a branch current with the base, and the
`quality`, `no-merge`, and `hygiene` checks. A push to an approved pull request
dismisses the approval, and force pushes and branch deletion are blocked.

The required `Code quality / quality` workflow job remains atomic for every
existing format, lint, type, test, export, and browser step. Dependency review
runs only for pull-request events inside that same job and rejects newly
introduced high-severity vulnerabilities and GPL/AGPL licenses.

The separate `No Merge / no-merge` workflow reads labels from
`pull_request` event data and performs no checkout or API request. It runs for
normal pull-request updates plus label addition and removal, failing with an
actionable annotation when the exact `No Merge` label is present. A per-pull-
request concurrency group cancels stale label-state runs. The lightweight job
therefore passes immediately after the label is removed without a new commit.

The `Repository hygiene / hygiene` job is a separate fast policy check for file
and action-reference defects, so those failures do not wait behind the
application quality chain.

The committed ruleset and the active GitHub ruleset are both required
configuration surfaces. Maintainers must update the active ruleset after
changing the importable JSON and preserve unrelated active settings, including
any approved operator bypass actors. The committed ruleset intentionally defines
no bypass actors. GitHub does not encode an informal "contributor" reviewer
class, so the repository must grant another trusted user permission to submit
an eligible review.

README uses a repository-local original SVG banner and badges linking to the
quality workflow, Pages workflow, deployed site, and MIT licence. The banner
contains no external font or asset references.

## Search metadata and discovery

The static export uses Next.js metadata in server-rendered route HTML and the
production origin `https://fretarium.com/` as its metadata base. Public routes
have distinct descriptive titles and descriptions, canonical URLs, Open Graph
metadata, and X summary-card metadata. Canonical and social URLs always use
the production root, including in an explicit `/fretarium` compatibility
build.

The public `robots.txt` permits crawlers and points to the static
`sitemap.xml`. The sitemap lists only the home, chord, scale, circle-of-fifths,
and trainer pages; Settings and Offline remain crawlable so their `noindex`
directives can be read, but are omitted from the sitemap. No last-modified
dates or other freshness claims are emitted without source data. The home page
provides a single `WebSite` JSON-LD node for the Fretarium name and canonical
URL. Share images use the existing same-origin 512-pixel app icon; no remote
assets, keyword meta tags, or unsupported structured-data types are added.

Search Console and Bing Webmaster verification, sitemap submission, URL
inspection, and redirect checks are operator tasks. They require domain
ownership and should be performed after deployment; they are not build-time
credentials or runtime dependencies.

## Domain model

### Pitch, tuning, and key types

```ts
type PitchClass = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
type Accidental = "natural" | "sharp" | "flat";
type Letter = "A" | "B" | "C" | "D" | "E" | "F" | "G";

interface Note {
  letter: Letter;
  accidental: Accidental;
  octave?: number;
}

interface NoteEvent {
  pitchClass: PitchClass;
  octave?: number;
  spelling: Note;
}

interface Tuning {
  id: string;
  label: string;
  strings: readonly NoteEvent[]; // physical low string first
}

interface AppSettings {
  tuning: Tuning;
  capoFret: number;
  handedness: "right" | "left";
  accidentalPreference: "sharp" | "flat";
  theme: "system" | "light" | "dark";
}
```

Pitch-class arithmetic never depends on spelling. Spelling is a separate
projection chosen from a key context or accidental preference. This separation
prevents B-sharp and C-flat from being silently treated as different pitches.

### Chord and voicing types

```ts
interface ChordQuality {
  id: string;
  displayName: string;
  intervals: readonly number[];
  requiredIntervals: readonly number[];
}

interface ChordSpec {
  id: string;
  root: PitchClass;
  quality: string;
  preferredSpelling?: Note;
}

type StringAction =
  | { kind: "muted" }
  | { kind: "note"; physicalFret: number; finger: 0 | 1 | 2 | 3 | 4 };

interface Barre {
  fret: number;
  fromPhysicalString: number;
  toPhysicalString: number;
  finger: 1;
}

interface ChordVoicing {
  id: string;
  chordId: string;
  strings: readonly StringAction[]; // physical low string first
  barre?: Barre;
  baseFret: number;
  highestFret: number;
  soundedStrings: number;
  pitchClasses: readonly PitchClass[];
  difficulty: {
    score: number;
    level: "easy" | "medium" | "hard";
    reasons: readonly string[];
  };
}

interface SavedProgression {
  id: string;
  name: string;
  chords: readonly {
    id: string;
    chord: ChordSpec;
    selectedVoicingId?: string;
  }[];
  settingsSnapshot: AppSettings;
  updatedAt: string;
}
```

`requiredIntervals` permits musically common omissions, such as the fifth in
extended chords, without admitting incomplete core identities. The interval
catalog is small authored theory data; generated fingering coordinates are not
stored or copied.

The progression builder's spelling control edits the existing global
`AppSettings.accidentalPreference`. It does not create progression-specific
state or mutate `ProgressionChord` records. Root options, chord labels, and
displayed voicing root notes are projected from the stored pitch class and the
active preference. A key-required accidental spelling is retained when it
matches the active preference, so E-sharp and B-sharp remain available in
sharp-key contexts; otherwise the pitch is projected through the selected
sharp/flat mapping. This keeps existing preferred spellings in persisted data
while allowing display-only switching without changing pitch, quality, voicing
selection, or order.

### Scale and key types

```ts
interface ScaleDefinition {
  id: string;
  name: string;
  description: string;
  intervals: readonly number[];
  positionSystem: "five-box" | "degree-per-position" | "3nps" | "caged";
  parentPentatonicId?: string;
  modeDegreeIndex?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
}

interface ScalePosition {
  id: string;
  number: number;
  system: "five-box" | "degree-per-position" | "3nps" | "caged";
  patternId: string;
  startFret: number;
  endFret: number;
  requestedStartFret: number;
  requestedEndFret: number;
  clipped: boolean;
  anchorStringIndex: number;
  anchorFret: number;
  anchorDegreeIndex: number;
  anchorPitchClass: PitchClass;
  handPositionFret: number;
  modalContext?: {
    modeDegree: number;
    parentMajorRoot: PitchClass;
    parentPositionNumber?: number;
  };
  notes: readonly FretboardNote[];
}

interface FretboardNote {
  stringIndex: number;
  fret: number;
  pitchClass: PitchClass;
  spelling: Note;
  interval: number;
  scaleDegree: number;
  isRoot: boolean;
}

interface KeyAnalysis {
  tonic: PitchClass;
  mode: "major" | "minor";
  relativeTonic: PitchClass;
  signature: { sharps: number; flats: number };
  diatonicChords: readonly {
    chord: ChordSpec;
    romanNumeral: string;
  }[];
}
```

### Persisted data envelope

```ts
interface StateEnvelopeV1 {
  app: "fretarium";
  schemaVersion: 1;
  settings: AppSettings;
  progressions: readonly SavedProgression[];
  trainer: {
    attempts: number;
    correct: number;
    currentStreak: number;
    bestStreak: number;
    updatedAt: string;
  };
}

type LoadResult =
  | { status: "empty" }
  | { status: "loaded"; data: StateEnvelopeV1 }
  | { status: "migrated"; data: StateEnvelopeV1; fromVersion: number }
  | { status: "error"; message: string; canExportRaw: boolean };
```

The stable key is `fretarium:state`. The schema version is part of the payload
and is migrated in pure code. Export files add an `exportedAt` field but reuse the
same versioned data shape.

## Public theory interfaces

```ts
interface TheoryError {
  code:
    | "invalid-input"
    | "out-of-range"
    | "unsupported-definition"
    | "no-result";
  field: string;
  message: string;
}

type TheoryResult<T> =
  | { ok: true; value: T }
  | { ok: false; errors: readonly TheoryError[] };

interface FretboardContext {
  tuning: Tuning;
  capoFret: number;
  handedness: "right" | "left";
  maxFret: number;
  accidentalPreference: "sharp" | "flat";
}

interface VoicingConstraints {
  maxFret: number;
  maxFretSpan: number;
  maxFingers: 1 | 2 | 3 | 4;
  minimumSoundedStrings: number;
}

function spellPitchClass(
  pitchClass: PitchClass,
  preference: "sharp" | "flat",
  keyContext?: KeyAnalysis,
): Note;

function noteAtFret(
  tuning: Tuning,
  stringIndex: number,
  physicalFret: number,
  capoFret: number,
): TheoryResult<NoteEvent>;

function getScaleNotes(
  scale: ScaleDefinition,
  root: PitchClass,
): readonly PitchClass[];

function generateScalePositions(
  scale: ScaleDefinition,
  root: PitchClass,
  context: FretboardContext,
): TheoryResult<readonly ScalePosition[]>;

function generateChordVoicings(
  chord: ChordSpec,
  context: FretboardContext,
  constraints: VoicingConstraints,
): TheoryResult<readonly ChordVoicing[]>;

function analyzeKey(
  tonic: PitchClass,
  mode: "major" | "minor",
  preference: "sharp" | "flat",
): KeyAnalysis;
```

`TheoryResult<T>` is a discriminated success/error union with stable field and
range errors. Every public function either returns a statically valid value or
that validation union. It does not throw for user-controlled input, mutate its
inputs, access global state, or silently downgrade an invalid request.

## Fretboard component contract

```ts
interface FretboardProps {
  tuning: Tuning;
  capoFret: number;
  startFret: number;
  endFret: number;
  handedness: "right" | "left";
  notes: readonly FretboardNote[];
  chordActions?: readonly StringAction[];
  labelMode: "note" | "interval" | "degree" | "none";
  showNonScaleNotes?: boolean;
  rootPitchClass: PitchClass;
  ariaLabel: string;
  id: string;
}
```

The component owns SVG layout only. It receives already-derived notes and chord
actions. It exposes:

- An `<svg>` with `role="img"`, `aria-labelledby`, `<title>`, and `<desc>`.
- A visible or visually hidden structured list of string/fret/note values.
- Root markers with a double border or symbol in addition to colour.
- Consistent note shapes for selected, root, correct, incorrect, and muted
  states.
- Pointer and keyboard interactions only when a quiz or selection mode needs
  them; static diagrams have no pointless tab stops.
- A mirror transformation for left-handed display that does not alter data
  indices.

## Voicing generation design

### Definition of playable

For each physical string, a candidate can be muted or can select one
chord-tone fret from capo through fret 24. A candidate is accepted only when:

1. At least three strings sound.
2. Every sounding pitch class belongs to the chord.
3. The root and every interval in `requiredIntervals` appear.
4. No non-open physical fret exceeds 24.
5. The highest minus lowest non-open fret is at most four.
6. A fingering solver assigns no more than four fingers.
7. A barre, if used, covers a contiguous group of at least two sounded strings
   at the same fret.
8. Finger order is monotonic and no finger is assigned to two different frets.

An "open string" under capo remains physically open at the capo and is not
included in the four-fret span. The diagram records the physical fretted fret;
displayed chord-tone spelling reflects the sounding pitch after capo.

### Search

The generator is a depth-first search over physical strings, pruned by:

- Candidate fret/pitch-class availability.
- Required-tone coverage still possible on remaining strings.
- Current fret span.
- Current sounded-string count.
- Quick finger-count lower bound.

Muted candidates are enumerated but not duplicated for strings whose mute state
cannot affect the accepted sounding shape. The complete result is deduplicated by
string action tuple, sorted by difficulty and then lowest physical fret, and
memoized by normalized chord, tuning, capo, and constraints.

There is no result cap. The UI virtualizes or pages large lists, while the
stored generator result remains complete. A first implementation benchmark must
measure the 95th-percentile supported searches. A Web Worker wrapper is allowed
if the main-thread benchmark exceeds 50 ms or visibly delays interaction; the
pure algorithm remains unchanged.

### Fingering solver

The solver first tries an assignment with no barre. It then tries a full or
partial barre at every repeated minimum-to-maximum fret that covers a
contiguous range. Remaining pressed frets are assigned in fret order to fingers
2-4. Equal-fret notes outside the selected barre may share the barre only if
they are in that contiguous range. Invalid crossed-finger assignments are
rejected. The accepted assignment with the fewest fingers, then the lowest
highest-finger index, is retained.

Difficulty is deterministic:

- Two points per independently pressed finger.
- One point per fret in the fretted span beyond one.
- Four points per barre.
- Two points for each interior muted string between sounded strings.
- `floor(max(0, highestFret - 7) / 3)` points for neck position.
- Easy: 0-8; medium: 9-14; hard: 15+.

These weights are a v1 planning baseline and shall be reviewed with the golden
fixture set. They do not alter acceptance; filters can never hide the existence
of the unfiltered result.

### Voicing proof-of-concept gate

Before chord UI implementation, a theory-only fixture report must cover:

- Open and barre major/minor shapes in standard tuning.
- Drop D and DADGAD examples.
- Capo 2 examples.
- Extended chords where the fifth is omitted.
- A deliberately impossible low-fret/constraint request.
- Inversion and muted-string ordering.
- Duplicate-shape detection.
- Runtime and result-count measurement.

Expected musical correctness is reviewed by a guitarist, with failures changing
the fingering solver before UI behavior is built around it.

## Scale and position design

### Scale calculation

Scales are authored as ordered semitone intervals. Scale notes are projected to
strings by:

`(openPitchClass + physicalFret) mod 12`, for `physicalFret >= capoFret`.

Physical fret values are absolute, including the capo offset. The app does not
silently treat a capo as a transposed tuning in scale storage. A capo-open
string is represented at physical fret `capoFret`, so its pitch shifts exactly
once.

### Pattern systems and position numbering

The physical low string is index 0 in the tuning array. A position is resolved
through an explicit system; a numeric identifier is never interpreted without
that system.

- **Five-box pentatonic.** Five anchors come from the parent major or minor
  pentatonic. The authored window remains independent from its anchor. This
  system and its existing geometry are unchanged by issue #51.
- **CAGED major/mode shapes.** Seven-note major scales and modes default to five
  tonic-relative CAGED labels `C`, `A`, `G`, `E`, `D`. Each shape has authored
  per-string note offsets rather than every scale note inside a rectangle. The
  low-string tonic establishes the family; the F-sharp-major starts are
  `1, 4, 6, 8, 10` with exact string/fret locations matching the reviewed
  reference geometry.
- **3NPS.** Seven-note scales expose seven tonic-relative patterns. Pattern 1
  anchors the selected tonic on the physical low string; patterns 2-7 begin on
  successive selected-scale degrees. Every anchor is normalized into the
  capo-to-capo-plus-11 cycle, so a later degree may resolve below the first
  pattern. Each physical string selects three consecutive scale locations.
  The generator chooses the nearest deterministic playable occurrences,
  enforces an increasing order and a bounded per-string span, and allows the
  upper-string range to shift instead of filtering a rectangle.
  The UI names this explicitly as `3NPS · tonic-first, lowest playable cycle`.
  Position metadata records the low-string index start and, when present, the
  common upper-string shift.
- CAGED positions are shape identities, not 3NPS numbers. Alternate or custom
  tunings return an explicit unsupported-combination result.
- **Six-note degree positions.** Six-note scales such as whole tone retain their
  degree-count system. This is a distinct current system; the former
  seven-note degree-window geometry is removed and never executes.

Every position carries its selected string/fret note locations as primary
pattern data. Anchor, hand/index position, requested range, physical range, and
clipping are independent metadata. An omitted or no-result pattern is explicit;
the implementation never substitutes an earlier note merely to fill a box.

For the unchanged standard-tuning E-A-D-G-B-E pentatonic system:

| Scale | Parent box ranges | Low-string anchors |
|---|---|---|
| A major pentatonic | 4-7, 6-10, 9-12, 11-14, 14-17 | 5, 7, 9, 12, 14 |
| A minor pentatonic | 5-8, 7-10, 9-13, 12-15, 14-17 | 5, 8, 10, 12, 15 |

Position 1 therefore displays A major at frets 4-7 and A minor at frets 5-8.
The wider second major box and third minor box contain the note needed to keep
two parent-pentatonic locations on every string. Position 5 completes the
current cycle and is not the position-1 shape transposed up an octave.

### Position proof-of-concept gate

Before dependent UI work, golden fixtures verify:

- A minor pentatonic, standard tuning, position 1, frets 5-8.
- A major pentatonic, standard tuning, position 1, frets 4-7 with anchor 5.
- E major pentatonic, starting from open low E.
- A major and A minor position-5 geometry distinct from position 1.
- Wider major position 2 and minor position 3 geometry.
- Drop D and DADGAD root movement.
- Capo 5 with physical rather than relative fret labels.
- Open-string and upper-neck clipping with requested-range reporting.
- Unique displayed ranges for all available positions.
- Harmonic minor degree windows.
- Major and minor blues five-box counts.
- Whole-tone six-position behavior.
- Left-handed display with unchanged data.
- D major 3NPS anchors `10, 0, 2, 3, 5, 7, 9`, with position 7 at frets 9-14.
- G major 3NPS position 1 with three notes per string and frets 5, 7, and 8 on
  the B and high-E strings.
- A Dorian position 1 equal in pitch/fret locations to G Ionian position 2,
  while retaining different tonic, mode-degree, and parent-key metadata.
- CAGED letters `C`, `A`, `G`, `E`, `D` and an unsupported result in non-standard
  tuning.
- Visible migration of removed seven-note degree links to CAGED C, and
  transitional five-shape links to C/A/G/E/D.
- F-sharp major CAGED ranges `1-4`, `4-8`, `6-9`, `8-12`, and `10-14`,
  with exact per-string note locations and hand positions `1, 4, 6, 8, 10`.

## Key explorer design

The circle is generated from pitch-class arithmetic, not 12 bespoke SVG
groups. Major keys advance clockwise by seven semitones. Relative minor is
the major tonic minus three semitones. Diatonic triads come from scale-degree
stacking and are assigned Roman numerals:

- Major: I, ii, iii, IV, V, vi, vii-dim.
- Natural minor: i, ii-dim, III, iv, v, VI, VII.

The selected-key model is shared by the progression template and scale routes.
The route links carry stable key parameters and open the destination client
screen after the static HTML is served.

The circle spelling control initializes its local preference from the existing
global `AppSettings.accidentalPreference` after browser state hydration. Later
circle choices update only that local preference; they do not dispatch a
settings action, write browser storage, or change the global Settings value.
Circle selection remains a stable position and major/minor mode rather than a
spelling-derived label, so a preference change regenerates the ring,
selected-key analysis, relative key, diatonic chords, and destination note from
the unchanged pitch-class selection. Scale and progression launch queries infer
an initial page-local display preference from an accidental in the written
tonic, preserving that circle context without storing a circle-only global
setting or changing persisted chord data. Changing the destination page's own
spelling control continues to use its existing global-settings behavior.

The selected circle node uses a bright amber surface with fixed dark ink so all
three visible labels meet normal-text contrast in either theme, including a
stored-theme bootstrap transition. A structural border or equivalent edge
encodes selection in addition to colour, while the global focus indicator
remains offset from that selected edge. The note remains unbroken, the
major/minor and relative labels use a compact secondary hierarchy, and a
selected node retains its relative label at narrow widths while unselected
relative labels may yield space. The node preserves its 44px target and the
existing roving-radio semantics at 320 CSS pixels, 200% zoom, and reduced
motion.

## Client state and persistence

### State ownership

A small client-side provider owns app settings, saved progressions, trainer
statistics, and transient UI state. State updates go through pure reducers and
are not embedded into route URLs unless they describe a shareable view.

Browser persistence is behind a repository interface:

```ts
interface StateRepository {
  load(): LoadResult;
  save(data: StateEnvelopeV1): SaveResult;
  export(data: StateEnvelopeV1): string;
  parseImport(text: string): ImportResult;
  clear(): ClearResult;
}
```

Writes are synchronous `localStorage` operations with explicit errors. A
failure replaces the "saved" indicator and retains the in-memory change. The
trainer records an attempt atomically to avoid score divergence.

The progression spelling control uses the same reducer action as the global
Settings control. The circle control intentionally does not. Because
`accidentalPreference` is already part of the v1 validated settings schema and
saved progression snapshots, no new storage key, schema version, or migration
is required for either entry point.

The saved-progression list expands a read-only ordered chord view independently
of the working builder. Compact diagrams make the selected shapes the primary
comparison, while a keyboard-operable disclosure retains the voicing facts,
pitch inventories, and string actions. Selected IDs are resolved with the
existing voicing generator against the saved progression's tuning and capo; the current
handedness and accidental preference affect presentation only. The view names
the saved context and warns when physical tuning or capo differs from the
current context. Since the snapshot belongs to the whole progression, it is not
proof that every selected ID was originally created under that context.
Unselected, unavailable, and generation-failure states remain distinguishable.
Viewing does not dispatch persistence actions. Explicit editing reopens the
record in the builder and requires confirmation if the current draft differs
from its saved baseline. The view state remains transient.

### Hydration and theme

Route HTML renders from deterministic defaults. Browser-only values are not
used to choose the server/client tree. After mount, the repository dispatches a
validated state hydration action.

Theme is the exception because it must apply before paint:

1. A small same-origin bootstrap script reads only the theme field from a
   defensively validated local value.
2. It sets `document.documentElement.dataset.theme` before styles paint.
3. It never creates React content and never accesses progression names or
   trainer records.
4. The React provider adopts the same theme after hydration.
5. The HTML element uses a hydration-warning boundary only for this
   pre-existing attribute.

The hydration proof-of-concept must run with stored dark and light values,
system dark and light modes, corrupt storage, denied storage, and JavaScript
slow-start. A console error or visible wrong-theme frame is a gate failure.

### Validation and migrations

Validation is total and path-specific. It checks:

- Root object and `app` discriminator.
- Numeric integer ranges, including `capoFret` and physical frets.
- Tuning string count and note spelling for the v1 schema.
- Known quality, scale, and preset identifiers.
- Progression count/length bounds and identifier uniqueness.
- Trainer counters as nonnegative safe integers.
- ISO timestamps.
- Unknown or future schema versions.

The v1 import limits are one MiB of JSON, 100 progressions, 256 chords per
progression, and 80 characters per progression name. These are validation
limits, not UI truncation rules; an over-limit import fails before parsing into
application state.

Known migrations are pure `migrate(version, value)` functions with fixture
tests. Unknown future versions are read-only errors and are never overwritten
automatically. Imports have an explicit maximum byte limit documented in the
UI; they are parsed before any state mutation.

## Deep-link design

The scales route uses a client-readable query such as:

```text
/fretarium/scales/?v=2&scale=major&root=D&view=position&system=3nps&position=7&label=degree
```

The app parses the query after hydration, validates every version, system,
pattern, enum, and range, and derives the view. A valid deep link can override
transient route state but does not silently overwrite saved settings. CAGED
pattern identifiers are stable letters; all other current systems use numeric
identifiers.

An old seven-note link with a position value but no `v`/`system` marker, an
explicit `degree-per-position` system, or a transitional `five-shape` system
is migrated visibly; removed geometry is not executed. Legacy degree links
reset to CAGED C. Transitional `five-shape` patterns 1-5 map to C/A/G/E/D
because they shared authored geometry during development. Six-note degree
links continue to use `degree-per-position`. New copied links always emit
`v=2`, an explicit system, and a pattern. Invalid parameters never echo raw
untrusted values into HTML.

The circle route passes the selected key to progression and scale links. Stored
progressions are not encoded in URLs.

### Native sharing for scale deep links

The existing scale share panel remains the user-owned share surface; ordinary
key-explorer navigation links do not become share actions. A small client-side
Web Share adapter owns capability detection and promise-result classification,
while the scale feature continues to own payload content and presentation.

The payload contains only localized title text, concise descriptive text, and
the absolute URL returned by the validated scale URL builder. It does not
serialize the persisted settings envelope, tuning catalogue, saved
progressions, or any other browser-local product data. The scale panel uses
`canShare` when the browser exposes it; an absent method, a false result, or a
thrown capability check produces no Share action. Copy link remains available.

```mermaid
sequenceDiagram
  participant U as User
  participant S as Scale share panel
  participant W as Web Share adapter
  participant O as Operating system
  U->>S: Activate Share
  S->>W: Share localized title, text, validated URL
  W->>O: navigator.share(payload)
  alt Share resolves
    O-->>W: Resolved
    W-->>S: shared
  else User cancels
    O-->>W: AbortError
    W-->>S: cancelled
  else Real failure
    O-->>W: Other rejection
    W-->>S: failed
  end
  S-->>U: Accessible result and retained Copy link
```

Cancellation is distinct from failure. A pending operation prevents duplicate
Share activations, completion is announced only after resolution, and other
rejections produce visible guidance without hiding the copy fallback. The
adapter is called directly from the user-activated event before any awaited
work so transient activation is not consumed.

No runtime service, application-specific URL, target-selection claim, file
payload, preview backend, or external request is introduced. The operating
system chooses the installed targets, and the static/secure-context/PWA
delivery model is unchanged.

## PWA and offline update design

### Manifest

A post-export script generates `out/manifest.webmanifest` using the normalized
base path:

```json
{
  "name": "Fretarium",
  "short_name": "Fretarium",
  "start_url": "/fretarium/",
  "scope": "/fretarium/",
  "display": "standalone",
  "icons": [
    { "src": "/fretarium/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/fretarium/icons/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

Icon art will be original or OFL/MIT-compatible and attributed. The generated
manifest values are validated by build-time assertions for both empty and
`/fretarium` base paths.

### Workbox service worker

`scripts/finalize-static-export.mjs` runs `workbox-build.generateSW` after Next
emits `out`:

- Precache the five feature routes, home route, dedicated offline route,
  generated JavaScript/CSS, icons, and manifest.
- Use revisioned `url` entries from the emitted hashed assets.
- Scope the script at `/fretarium/sw.js` and reject registration if scope is
  outside the normalized base path.
- Match a known, precached route first. Only an unknown or failed navigation
  falls back to the dedicated offline route.
- Cache immutable build assets cache-first; treat navigation as
  network-first while online and cached fallback while offline.
- Do not cache or proxy cross-origin requests.
- Do not enable push, sync, periodic sync, geolocation, or notifications.

Registration occurs only in a production static-export preview, in an
interactive client component after `window.load`. It is disabled for `next
dev` to prevent development assets from contaminating caches. The
`workbox-window` integration listens for `waiting`, displays a persistent
"Update available" notice, and waits for an explicit user action. That action
sends `SKIP_WAITING`; `controlling` reloads once. Regular online visits detect
updates, but do not force an active learner out of a quiz.

The service worker is the only cache layer for offline behavior. No IndexedDB
copy of saved data is required.

### PWA proof-of-concept gate

The first PWA merge requires Playwright evidence that:

- `serviceWorker.ready` controls the `/` page.
- The registration scope equals `/`.
- Each v1 route reloads with the browser offline.
- The service worker makes no external request.
- A simulated newer worker remains waiting until the update action.
- A registration failure leaves the online app usable and shows a warning.

## Error-handling matrix

| Condition | Boundary | User response | State treatment | Verification |
|---|---|---|---|---|
| Invalid typed input | Theory function | Validation result with field error | No mutation | Unit test |
| Unsupported chord/scale ID | URL or UI adapter | Safe default plus visible warning | Keep valid values | Invalid-link e2e |
| No playable voicing | Voicing UI | No-results explanation and constraint reset action | Preserve chord/progression | Generator fixture |
| Storage denied | Repository | "Cannot save in this browser" banner | Continue in memory | Playwright fault injection |
| Storage quota | Repository | Unsaved banner and export action | Keep old persisted and new memory state | Quota stub |
| Corrupt state | Repository | Warning with reset/export details | Never overwrite automatically | Migration fixtures |
| Future schema | Repository | Version error; read-only options | Preserve raw value | Fixture |
| Import too large/invalid | Import adapter | Atomic path-specific errors | Preserve existing state | Import matrix |
| Theme bootstrap denied | Theme script | Use system CSS theme | Theme state remains usable | Slow/corrupt storage e2e |
| SW registration fails | PWA adapter | Offline capability warning | Online app continues | Browser stub |
| Offline route is unavailable | Service worker | Offline fallback with cached-route links | No state change | Offline e2e |
| Static asset missing | Build verifier | Fail CI with exact path mismatch | No deploy | Export assertion |
| Third-party network request | E2E network monitor | Fail test with origin URL | Test stops | Request audit |

Production console diagnostics must not print progression names, custom tuning
labels, import contents, or raw saved JSON.

## UI, accessibility, and responsive design

Fretarium uses a mobile-first layout:

- App navigation collapses into a compact menu or bottom navigation without
  duplicate focus order.
- Feature controls are one column on phones and a constrained control/content
  grid on larger screens.
- Primary buttons and fretboard targets are at least 44 by 44 CSS pixels.
- Fretboard overflow is confined to a labeled scroll region with a visible
  indication that more frets are available.
- A desktop can use multi-column results; phones get one voicing card at a time
  in the virtualized sequence.
- Root and correctness states use labels, icons, border styles, and colour.
- Focus stays visible in dark and light palettes.
- Motion is limited to short, nonessential transitions and disabled by
  `prefers-reduced-motion`.

The theme token layer defines foreground, background, surface, border, focus,
root, selected, correct, incorrect, and muted tokens. Contrast is checked in
both light and dark modes. Colour names are semantic tokens, never direct
component CSS values.

## Performance budget

| Metric | Release gate |
|---|---:|
| Initial route JS, compressed | 250 kB maximum |
| Largest Contentful Paint | 2.5 s maximum |
| Interaction to Next Paint | 200 ms maximum |
| Cumulative Layout Shift | 0.1 maximum |
| Lighthouse Performance | 90 minimum |
| Lighthouse Accessibility | 90 minimum |
| Lighthouse Best Practices | 90 minimum |
| Lighthouse SEO | 90 minimum |
| Supported voicing generation | 50 ms p95 main-thread benchmark or worker |

Initial rendering loads only the shell and home route. Theory feature modules are
route-split. If a shared module falls into the initial chunk, the bundle gate
fails and the import boundary is revised rather than raising the budget.

## Unit and component test strategy

### Pure theory tests

Vitest covers:

- Twelve-note wrapping and octave transitions.
- Every interval formula, quality, and scale definition.
- Enharmonic spelling for all twelve roots in sharp/flat contexts.
- All preset tuning note arrays and valid custom tuning edges.
- `noteAtFret` with capo and invalid physical frets.
- Handedness as a component-only visual transform with unchanged note indices.
- Chord voicing coverage, mutation safety, deterministic order, and deduping.
- Impossible fingering and no-results branches.
- Scale position numbering, counts, fret clips, and the A-minor acceptance case.
- Key signatures, relative keys, diatonic chords, and Roman numerals.
- Valid, invalid, unknown, and migrated storage envelopes.
- Import size, schema, path errors, and atomic no-change behavior.

Coverage gates use Vitest's V8 provider: at least 90% line/branch coverage for
`lib/theory` and at least 80% for `lib/storage`. A high score does not replace
the musical golden fixtures.

### Component tests

Testing Library covers keyboard names, form validation, state transitions,
progression operations, empty results, storage warnings, theme selection,
structured fretboard output, and no duplicate accessible labels. SVG pixels are
not asserted; semantic markers and visual e2e screenshots are.

## End-to-end strategy

Playwright serves the real static `out` directory at a base-path-aware URL. CI
uses desktop Chromium, mobile Chromium, and mobile WebKit projects. A Firefox
smoke project covers cross-engine parsing and storage behavior.

The four functional projects exclude `performance.spec.ts`. A dedicated
`performance-chromium` project owns that spec and depends on all functional
projects, so the normal E2E command completes the parallel browser matrix before
starting the INP benchmark without concurrent Playwright test work. The
benchmark project does not retry threshold failures. Contributors can run it
independently with `npm run e2e:performance`, which disables project
dependencies and uses one worker.

Required suites:

1. Build all pages and verify root-to-subpath asset requests.
2. Create, reorder, rename, reopen, and delete a progression.
3. Compare filters and select a voicing.
4. Open A minor pentatonic position 1 and verify frets 5-8 in the structured
   note list.
5. Use a scale deep link and invalid-link fallback.
6. Complete one quiz in every trainer mode using keyboard input.
7. Export, clear, import, and reject a malformed data file.
8. Deny and fill `localStorage` using browser initialization scripts.
9. Test left-handed, dark/light, reduced-motion, and 320-pixel layouts.
10. Wait for `serviceWorker.ready`, switch the browser offline, reload every
    v1 route, and complete a local action.
11. Fail on any request whose origin is not the test origin.
12. Run Axe on representative routes in dark and light themes.
13. Run Lighthouse against the deployed Pages release candidate.

## Privacy and licensing design

- The production export allows no external resource or connection destination.
  A future static CSP may restrict `connect-src` to self, but it must not
  introduce an unsafe-inline script exception solely to accommodate the
  framework. Its hashes or policy shall be validated against the exact export.
- The exported app uses system fonts and locally owned icons.
- No cookie is set by application code.
- No analytics, error-reporting, ads, telemetry, fingerprinting, or third-party
  API is included.
- GitHub Pages itself serves the site; Fretarium sends no saved app data back to
  GitHub.
- Every dependency and distributable asset has a compatible licence recorded
  through the normal npm or project attribution process.

## Risks and mitigations

| Risk | Likelihood | Impact | Mitigation and gate |
|---|---|---|---|
| Generated shapes are theoretically valid but awkward | Medium | High | Fingering definition, golden fixture review, guitarist sign-off before UI |
| Exhaustive search is slow or huge | Medium | High | DFS pruning, memoization, benchmark, worker fallback, virtualized complete result |
| Scale boxes disagree with familiar pedagogy | Medium | High | Explicit anchor/window rules and musician-reviewed fixtures |
| Pages assets or SW use the wrong path | Medium | High | Hello-world deploy first; build path assertions; offline sub-path e2e |
| localStorage causes hydration or theme flash | Medium | Medium | Deterministic SSR tree, pre-paint theme bootstrap, PoC matrix |
| Local storage is unavailable | High in some modes | Medium | Session fallback, visible failure, JSON export |
| Next.js/tool versions drift from plan baseline | Medium | Medium | Verify latest stable and security state at bootstrap; package-lock and Dependabot |
| Service worker serves stale application code | Medium | Medium | Workbox revisions, explicit waiting update, cache-bypass build test |
| Accessibility is deferred to release | Medium | High | Shared semantic fretboard, per-feature Axe, keyboard and contrast gate |
| Scope grows into 7/8-string/audio/account features | Medium | Medium | v1 non-goals and backlog discipline |

## Decision records

### Decision 1 - Static export and Pages - 2026-12-10 (updated 2026-12-12)

**Decision.** Build with Next.js static export and deploy only `out` to the
root of `https://fretarium.com/`. Preserve `/fretarium` as an explicit
compatibility build path.

**Context.** The app needs shareable URLs and a modern component stack but no
server, account, or remote data. The custom domain serves the project at its
origin root, while the legacy GitHub Pages URL redirects to that domain.

**Options.** A Vercel/server deployment is simpler for Next but violates the
hosting constraint. Plain Vite is static but discards the requested Next.js
App Router requirement. Static Next is the narrow compatible option.

**Rationale.** It meets the requested stack and ownership model while ensuring
production links and assets resolve at the custom-domain root; the shared
base-path helper retains sub-path compatibility.

**Impact.** Build-time URL planning is mandatory, route handlers are banned, and
Pages-specific workflow permissions are needed.

**Review.** Reassess only if the hosting target or no-server requirement changes.

### Decision 2 - Pure theory plus shared typed context - 2026-12-10

**Decision.** Keep all note, chord, scale, voicing, key, and position logic in
`lib/theory` with inputs expressed as plain serializable objects.

**Context.** Music behavior drives five routes and the storage/persistence
surface. UI-coupled calculations would make edge cases and worker use expensive.

**Options.** Keep hooks near each feature for speed, or centralize the theory.
The latter has a one-time contract cost but prevents divergence.

**Rationale.** Pure functions make golden tests, memoization, worker extraction,
and future non-React clients practical.

**Impact.** UI tasks depend on stable types. Invalid browser or URL inputs must
be normalized before entering the theory boundary.

**Review.** Reassess if a concrete measurement shows serialization is a
meaningful performance bottleneck.

### Decision 3 - Exhaustive bounded voicings - 2026-12-10

**Decision.** Define playability as the bounded physical constraints in this
document and return every unique accepted voicing rather than a curated or
arbitrarily limited list.

**Context.** "All playable voicings" is otherwise undefined and potentially
infinite if unrealistic frets and fingerings are admitted.

**Options.** Curated datasets are fast but violate the algorithmic requirement.
Unbounded search is not testable. The bounded exhaustive solver balances both.

**Rationale.** It is reproducible, explainable, and generates tuning/capo-aware
results without copied shapes.

**Impact.** The fingering solver and UI virtualization are release-critical.

**Review.** Reassess only after the PoC fixture report and user review.

### Decision 4 - Explicit position systems - 2026-12-15

**Decision.** Keep five-box pentatonic geometry as-is. Make CAGED the default
for seven-note major/mode views, retain 3NPS as the explicit alternative, and
remove the former fixed five-fret degree windows from seven-note views. Exact
per-string notes, anchor, hand/index position, physical range, and modal parent
context are serializable.

**Context.** A bare “Position 1” varies across teaching systems, while the old
implementation silently equated each scale-degree anchor with a rectangular
five-fret range and monotonically moved anchors above fret 24.

**Options.** Continue the private convention, replace it silently, use one
universal shape catalog, or version and name each convention. Renaming only in
the UI would not fix octave/per-string geometry; silently changing numbers
would reinterpret existing share links.

**Rationale.** An explicit system preserves user intent and cross-app
traceability. CAGED's authored per-string shapes match the reviewed
hand-position geometry without showing every in-window scale note; the 3NPS
alternative retains tonic-relative octave wrapping. Removed-system URLs
migrate visibly, CAGED is not applied deceptively to arbitrary tuning, and
pentatonic work remains isolated from issue #25.

**Impact.** Position state gains a system and pattern identifier. The UI and
assistive output become more explicit, while theory code takes responsibility
for exact note selection rather than delegating it to a range filter.

**Review.** Reassess only when the CAGED or 3NPS fixtures demonstrate a better
deterministic compatibility rule.

### Decision 5 - Versioned localStorage repository - 2026-12-10

**Decision.** Store one validated, versioned envelope at `fretarium:state`, with
pure migration and atomic validated imports.

**Context.** Saved progressions and trainer data must survive sessions without
accounts, SSR mismatches, or silent corruption.

**Options.** IndexedDB adds structure but is excessive for small records.
Separate keys are easy initially but make atomic export and migration harder.

**Rationale.** One envelope gives a coherent import/export boundary and simple
failure semantics while remaining below typical localStorage limits.

**Impact.** Oversized saved data must be rejected visibly; no background remote
sync is available.

**Review.** Reassess if measured v1 records approach browser storage limits.

### Decision 6 - Workbox-generated service worker - 2026-12-10

**Decision.** Generate a Workbox service worker after static export and provide
an explicit waiting-update flow.

**Context.** Handwritten cache manifests commonly drift with Next's hashed
assets, while Pages adds a non-root scope.

**Options.** No PWA fails the scope. A handwritten worker has no build
dependency but is error-prone. A Next PWA plugin risks framework coupling.

**Rationale.** `workbox-build` operates on final files and does not add a
framework runtime dependency.

**Impact.** The postbuild script and offline Playwright suite become release
infrastructure, and cache generation must be base-path aware.

**Review.** Reassess if the generated precache exceeds the documented size
budget or a future Next release changes export layout.

### Decision 7 - Protected pull requests and required checks - 2026-12-10

**Decision.** Require one approving review plus the atomic `quality`, label-aware
`no-merge`, and fast `hygiene` checks for the default branch, with stale
approvals dismissed and no bypass in the committed ruleset.

**Context.** Required quality steps already run together, but `main` has no
ruleset and the repository must reject direct or unreviewed updates.

**Options.** Protect individual workflow steps as separate checks gives finer
visibility but weakens atomicity and expands ruleset maintenance. A branch
protection rule is simpler but less portable than an importable ruleset.
Requiring Code Owner review cannot be satisfied by a sole Code Owner approving
their own work. Re-running the full quality workflow for label changes is
unnecessary and expensive.

**Rationale.** One stable required check covers the full quality chain, a
separate label check captures non-code merge holds, a lightweight hygiene check
exposes repository-policy failures early, and one general eligible review
supports maintainers and trusted contributors without defining a bypass in the
committed configuration.

**Impact.** A second eligible reviewer must exist before pull requests can
merge. Dependency changes add security and license review to the critical
path, and the ruleset must be imported before protection takes effect.

**Review.** Reassess when the repository gains formal teams or a reviewer model
that can encode narrower eligibility.

### Decision 8 - Canonical SEO for static export - 2026-12-12

**Decision.** Emit page-specific metadata in static HTML, publish root-origin
robots and sitemap files, and mark utility-only routes noindex.

**Context.** The live home page had only the brand name as its title, no
canonical or social metadata, and `sitemap.xml` returned 404. The configured
robots resource did not advertise a sitemap.

**Options.** Add a remote SEO service or generate metadata at request time, or
use Next.js static metadata and same-origin files. The former options violate
the no-service and static-export boundaries.

**Rationale.** Search guidance emphasizes clear unique titles, relevant
descriptions, crawlable links, and canonical URLs. A sitemap can help a new
site with few external links, while `WebSite` structured data lets Google
consider the intended site name. None guarantees indexing or rankings.

**Impact.** The export validator checks required SEO files, page metadata,
canonical sitemap URLs, noindex utility routes, and homepage structured data.
Search Console and Bing verification and submission remain manual.

**Review.** Reassess when public routes, canonical hosting, social image
assets, or search-engine guidance changes.

### Decision 9 - Dedicated pull-request label merge guard - 2026-12-18

**Decision.** Require a separate `no-merge` status from a lightweight workflow
that fails while the exact `No Merge` label is present.

**Context.** A maintainer needs to stop an otherwise ready pull request from
merging without coupling a label change to a new commit or the complete quality
matrix. A workflow alone is advisory unless the protected branch requires its
check.

**Options.** Add `labeled` and `unlabeled` events to the quality workflow and
reuse `quality`, but that repeats all build and browser checks for metadata
changes. Use a status-only external service, but that adds credentials and an
external dependency. A separate pull-request workflow is fast and self-contained.

**Rationale.** The dedicated check evaluates the current event payload, reruns
for label transitions, produces no application or third-party dependency, and
provides a stable ruleset context distinct from the atomic quality chain.

**Impact.** Maintainers must preserve the repository label and both the
committed and live required-check configurations. A missing or failed
`no-merge` check blocks default-branch merges.

**Review.** Reassess if GitHub supports a native label condition in repository
rulesets or if repository merge governance moves to a different policy system.

### Decision 10 - Git-index repository hygiene - 2026-12-18

**Decision.** Use one dependency-free Node checker against Git index entries and
blob objects, with a small dedicated workflow and an explicit allowlist.

**Context.** Editor settings do not guarantee committed encoding or modes, and
mutable action tags can change after a workflow is reviewed. A broad directory
walk would inspect ignored generated output and become platform-dependent.

**Options.** Duplicated shell commands are harder to run consistently. A new
third-party scanner adds dependency and service-review scope. A committed
Node/Git checker is local, deterministic, and cross-platform at the repository
scale.

**Rationale.** The Git index is the source of truth for what a commit publishes;
the checker can therefore share one policy between contributor machines and
CI while excluding generated files. An allowlist forces licensing, tooling,
and static-delivery review before a new format enters version control.

**Impact.** New file types and extensionless paths require an intentional policy
and fixture update. Workflow action refs must remain full commit SHAs, while
Dependabot continues weekly update proposals. PNG remains the only tracked
binary format; SVG and source/configuration/documentation formats remain text.

**Review.** Reassess if the repository gains a second binary class, a reusable
workflow policy, or enough tracked content that one-pass Git blob retrieval
needs a streaming implementation.

## Requirement coverage

The implementation task plan explicitly maps every requirement in
`requirements.md` to at least one task. The theory boundary satisfies the
shared tuning, scale, chord, and trainer rules; UI tasks must call rather than
reimplement that boundary.

## Approval checkpoints

Approval of this design accepts:

- The six-string v1 boundary.
- The bounded exhaustive voicing definition.
- Explicit five-box, CAGED, 3NPS, and six-note degree-position rules.
- `docs/specs/` as the future repository location.
- Lighthouse category score 90 and the stated Core Web Vitals limits.
- GitHub Pages at `https://fretarium.com/`, with `/fretarium` compatibility
  builds.

Changing one of these after implementation begins requires re-estimating the
dependent tasks and updating all three specification files.

## References

- [Next.js static exports](https://nextjs.org/docs/app/guides/static-exports)
- [Next.js metadata API](https://nextjs.org/docs/app/api-reference/functions/generate-metadata)
- [Google Search SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide)
- [Google title-link guidance](https://developers.google.com/search/docs/appearance/title-link)
- [Google snippet and meta-description guidance](https://developers.google.com/search/docs/appearance/snippet)
- [Google canonical URL guidance](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)
- [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview)
- [Google robots.txt guidance](https://developers.google.com/search/docs/crawling-indexing/robots/intro)
- [Google site-name structured data](https://developers.google.com/search/docs/appearance/site-names)
- [GitHub Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
- [Lighthouse offline start URL](https://developer.chrome.com/docs/lighthouse/pwa/offline-start-url/)
- [Lighthouse service worker guidance](https://developer.chrome.com/docs/lighthouse/pwa/service-worker/)
