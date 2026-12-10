# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Guitar learners practicing with an instrument nearby.
- Guitarists and songwriters exploring theory, voicings, scales, and progressions.
- Privacy-conscious musicians who need an account-free tool.
- Contributors extending a documented, testable open-source application.

## Product Purpose

Fretarium is a mobile-first, privacy-first guitar workbench for calculating
and exploring tuning-aware chords, scales, keys, and note practice. Success
means a musician can use every v1 feature at the instrument, including offline
after the first successful load, without accounts, tracking, or cloud storage.

## Positioning

Fretarium derives chord voicings and scale positions from the active tuning,
capo, and authored theory rather than displaying a copied shape library. One
framework-free theory engine drives the fretboard, progression, scale,
trainer, and key experiences.

## Operating Context

- Runs as a static PWA on GitHub Pages below `/fretarium/`.
- Used primarily on phones, tablets, and laptops beside a six-string guitar.
- Supports mouse, touch, keyboard, screen readers, left-handed display, and
  light, dark, or system appearance.
- Works without audio, microphone access, accounts, cookies, or networked
  application data.

## Capabilities and Constraints

- Generate bounded, exhaustive chord voicings from authored interval formulas.
- Generate whole-neck and numbered scale positions for the approved catalog.
- Build, save, reopen, reorder, and share local-only chord progressions.
- Train note recall in three configurable, no-audio modes.
- Explore the circle of fifths and connect keys to chord and scale workflows.
- Support Standard, Drop D, DADGAD, Open G, Open D, half-step-down, and custom
  six-string tunings with a physical capo model.
- Keep the fretboard renderer data-driven for arbitrary string arrays; expose
  only six-string product settings in v1.
- Persist one validated, versioned state envelope in local browser storage.
- Prohibit server routes, request-time rendering, runtime external requests,
  analytics, telemetry, remote fonts, audio, accounts, cloud sync, tuner,
  metronome, print/PDF, tab editing, and 7/8-string product UI.

## Brand Commitments

- Product name: Fretarium.
- Public repository: `Snuggless/fretarium`.
- Product experience: an Operate-mode workbench with a warm, tactile
  paper/wood/amber language, strong typography, excellent dark mode, and
  mobile ergonomics.
- Privacy and usability remain higher priorities than visual expression.
- The project is MIT licensed, copyright 2026 Snuggless.
- Only original or compatibly licensed assets may be distributed.

## Evidence on Hand

- Approved requirements: `docs/specs/requirements.md`.
- Approved technical design: `docs/specs/design.md`.
- Approved implementation plan: `docs/specs/tasks.md`.
- No incumbent visual system, customer claims, testimonials, or benchmark
  evidence exists. Future work must not fabricate them.

## Product Principles

1. Derive music behavior deterministically instead of importing shape datasets.
2. Preserve the user's privacy and ownership of browser data.
3. Make the fretboard's visual and structured representations equally clear.
4. Prefer familiar, dependable workbench controls over decorative product UI.
5. Prove static delivery, offline behavior, accessibility, and performance with
   repeatable evidence.

## Accessibility & Inclusion

Fretarium targets WCAG 2.2 AA. All v1 routes support keyboard operation,
screen-reader-readable fretboard equivalents, non-colour states, reduced
motion, 44px mobile targets, 320px viewports, and 200% zoom.
