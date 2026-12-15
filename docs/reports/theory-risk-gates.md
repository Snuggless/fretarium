---
post_title: "Fretarium theory risk-gate evidence"
author1: "Snuggless"
post_slug: "theory-risk-gate-evidence"
microsoft_alias: "n/a"
featured_image: ""
categories:
  - "software"
tags:
  - "fretarium"
  - "music-theory"
  - "validation"
ai_note: "Generated with GitHub Copilot from automated Vitest fixtures."
summary: "Automated voicing and scale-position evidence for T-008 and T-009."
post_date: "2026-12-10"
---

## Status

This report records deterministic automated evidence only. It does not claim
musician review or human signoff. The required fingering-quality and
scale-position musician review remains open before dependent UI work.

## Voicing risk gate

The exhaustive generator uses only authored chord intervals and physical string
search. It stores no chord-shape dataset, has no result cap, and returns a
`no-result` `TheoryResult` instead of relaxing invalid constraints.

### Concrete fixtures

| Fixture                        | Constraint or context                     | Observed automated evidence                                                                       |
| ------------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------- |
| E major, standard tuning       | Frets 0-5                                 | Shape `[0, 2, 2, 1, 0, 0]` is present.                                                            |
| F major barre, standard tuning | Frets 0-5                                 | Shape `[1, 3, 3, 2, 1, 1]` is present with a valid barre assignment.                              |
| A minor, standard tuning       | Frets 0-5                                 | Shape `[0, 0, 2, 2, 1, 0]` is present.                                                            |
| B minor barre, standard tuning | Frets 0-5                                 | Shape `[x, 2, 4, 4, 3, 2]` is present.                                                            |
| D major, Drop D                | Frets 0-5                                 | Shape `[0, 0, 0, 2, 3, 2]` is present.                                                            |
| D major, DADGAD                | Frets 0-5                                 | Shape `[0, 0, 0, 2, x, 4]` is present.                                                            |
| D major, capo 2                | Standard, frets 2-6                       | Shape `[x, 5, 4, 2, 3, 2]` uses physical capo-open frets 2 and does not double-count the capo.    |
| C9                             | Standard, frets 0-5, four strings minimum | A result without pitch class 7 exists while root, major third, seventh, and ninth remain covered. |
| C major impossible request     | Fret 0 only, six strings minimum          | Returns `no-result`; no invalid shape is fabricated.                                              |
| C major full-neck count        | Standard, frets 0-24                      | 1,430 unique accepted structures.                                                                 |
| E minor full-neck count        | Standard, frets 0-24                      | 2,097 unique accepted structures.                                                                 |
| C9 full-neck count             | Standard, frets 0-24                      | 1,512 unique accepted structures.                                                                 |

All returned structures were checked for chord-tone-only pitches, required-tone
coverage, at least three sounded strings, a maximum four-fret non-open span,
finger assignments, deduplication, immutable output, and deterministic sort
order. Handedness produced identical physical theory data.

### Runtime gate

Eight uncached major-chord searches through fret 10 were measured in one
`performance.now()` loop. The test asserts that the sorted 95th-percentile sample
is below 50 ms. It passed in the theory suite run documented below.

## Scale-position risk gate

The position generator uses physical string index 0 as the low string. It finds
the first root at or above the capo in a twelve-fret octave, then anchors later
positions by ascending authored degree intervals.

For pentatonic and blues scales, those anchors identify positions but do not
define their windows. Interval-relative position geometry keeps all five boxes
inside one 12-fret cycle. Four boxes span four frets; the major second box and
minor third box span five frets so each string retains two parent-pentatonic
locations. Requested and physical ranges remain separate so capo and fret-24
clipping cannot make two selectable positions reuse a visible box.

### Concrete fixtures

| Fixture                           | Observed automated evidence                                                                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A major pentatonic, standard      | Ranges are 4-7, 6-10, 9-12, 11-14, and 14-17 while anchors are 5, 7, 9, 12, and 14; position 1 displays frets 4-7 and anchor 5.                               |
| A minor pentatonic, standard      | Ranges are 5-8, 7-10, 9-13, 12-15, and 14-17 while anchors are 5, 8, 10, 12, and 15; every position has two parent locations per string.                      |
| Every standard-tuning root        | Major and minor pentatonic produce two parent locations per string for every unclipped position across all twelve roots.                                      |
| All six built-in tunings          | A major and A minor pentatonic preserve the same five interval-relative ranges from the physical low-string anchor and never repeat position 1 as position 5. |
| E major pentatonic, standard      | Position 1 requests frets -1-2 and reports the physical open-string intersection as frets 0-2 with anchor 0.                                                  |
| A minor pentatonic, capo 6        | Available ranges are 17-20, 19-22, 21-24, and 24-24; the fifth requested range has no physical intersection and is omitted.                                   |
| Minor pentatonic, maximum fret 16 | Final range requests 14-17, displays 14-16, and remains distinct from the preceding range.                                                                    |
| Major and minor blues             | Each uses complete parent-pentatonic geometry and includes blue notes when they fall in-window.                                                               |
| Clustered custom tuning           | Selection applies the interval-relative mapping deterministically and returns unique displayed ranges.                                                        |
| Harmonic minor                    | Seven degree-anchored five-fret windows retain anchor-as-start behavior.                                                                                      |
| Whole tone                        | Six degree-anchored five-fret windows retain anchor-as-start behavior.                                                                                        |
| Left-handed display               | Position data is byte-for-byte structurally equal to right-handed data.                                                                                       |

## Automated validation record

The full unit/coverage suite completed with:

- 22 test files passed.
- 248 tests passed.
- 0 failures.
- V8 overall coverage: 94.35% statements, 94.24% lines, 90.57% branches, and
  100% functions.
- The scale theory file has 85.48% statement and 85.48% line coverage.

## Required human review

- **Musical playability:** A guitarist must review the accepted set for awkward
  finger order, fingering ergonomics, barre pressure, and whether the chosen
  minimum-barre solution matches practical teaching.
- **Scale pedagogy:** A musician must confirm that independently selected
  four-fret windows and degree-anchored five-fret windows are useful beyond the
  required fixtures.
- **Extended-chord omissions:** A musician must confirm the authored required
  tones for dominant, major-seventh, minor-seventh, add-nine, ninth, major-ninth,
  and minor-ninth omissions.

No human-signoff claim is made in this report.

## Coordinating implementation review

On 2026-12-10, the coordinating implementation session approved the bounded
generator and position system as the v1 baseline. It approved optional fifth
omission for 7, maj7, m7, add9, 9, maj9, and m9; monotonic finger order;
contiguous minimum-fret partial/full barre; the listed open/barre/capo/Drop
D/DADGAD fixtures; and five-box and degree-anchored windows.

The voicing UI must describe these results as accepted practical voicings and
must identify omitted fifths instead of implying a complete theoretical pitch
inventory. This is an agent-side technical review, not human guitarist
signoff. The separate human approval gate remains open before a
human-reviewed release claim.

On 2026-12-15, research for issue #25 disproved the assumption that all five
pentatonic boxes can remain four frets wide with two notes per string. The
major second box and minor third box require the extra fret. The prior
complete-window search repeated position 1 at the next octave; interval-relative
one-cycle mapping supersedes both that selector and the original anchor-as-start
rule. Browser evidence covers the Scale Explorer in desktop/mobile Chromium,
Firefox, and mobile WebKit.
