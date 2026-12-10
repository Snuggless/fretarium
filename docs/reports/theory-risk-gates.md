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

### Concrete fixtures

| Fixture                           | Observed automated evidence                                                             |
| --------------------------------- | --------------------------------------------------------------------------------------- |
| A minor pentatonic, standard      | Position 1 spans physical frets 5-8 and contains pitch classes A, C, D, E, and G.       |
| E major pentatonic, standard      | Position 1 starts at fret 0 and ends at fret 3.                                         |
| A minor pentatonic, Drop D        | Position 1 root anchor is physical fret 7.                                              |
| A minor pentatonic, DADGAD        | Position 1 root anchor is physical fret 7.                                              |
| A minor pentatonic, capo 6        | Position 1 spans physical frets 17-20; labels are not reduced by the capo.              |
| Minor pentatonic, maximum fret 17 | Final window reports requested end 18, clips to 17, and emits no fret 18 marker.        |
| Major and minor blues             | Each generates five parent-pentatonic positions and includes blue notes when in-window. |
| Harmonic minor                    | Seven degree-anchored five-fret windows are generated.                                  |
| Whole tone                        | Six degree-anchored five-fret windows are generated.                                    |
| Left-handed display               | Position data is byte-for-byte structurally equal to right-handed data.                 |

## Automated validation record

The targeted theory suite completed with:

- 5 test files passed.
- 118 tests passed.
- 0 failures.
- V8 theory coverage: 94.1% statements, 94.0% lines, 90.26% branches, and
  100% functions.

## Required human review

- **Musical playability:** A guitarist must review the accepted set for awkward
  finger order, fingering ergonomics, barre pressure, and whether the chosen
  minimum-barre solution matches practical teaching.
- **Scale pedagogy:** A musician must confirm that degree-anchored four-fret and
  five-fret windows are useful beyond the required fixtures.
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
