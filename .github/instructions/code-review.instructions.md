---
description: "Review Fretarium changes for static, privacy, theory, accessibility, offline, and test regressions."
applyTo: "**"
excludeAgent: "cloud-agent"
---

# Fretarium code-review checklist

Use root `AGENTS.md` as the baseline. These instructions prioritize review
work; do not duplicate or replace the handbook.

- Report only actionable defects on changed lines or tied to a concrete changed
  scenario. Do not report general style concerns already enforced by ESLint or
  Prettier.
- Prioritize correctness, security and privacy, accessibility, offline behavior,
  and user-data-loss risks over optional refactors or subjective preferences.
- Flag static-export regressions: route handlers, middleware, server actions,
  ISR, redirects, rewrites, request-time server dependencies, or code that
  requires a Next.js server at runtime.
- Verify Pages base-path safety for routes, `Link` targets, assets, manifest
  values, service-worker registration, and generated export paths under
  `/fretarium`.
- Flag analytics, cookies, telemetry, secrets, remote fonts or assets, external
  APIs, or any other runtime request outside the app's own origin.
- Enforce the framework- and browser-free `lib/theory/` boundary. Require
  authored interval data plus algorithmic voicing generation; do not accept
  copied or incompatible chord-shape data or assets.
- For theory changes, inspect pitch spelling, enharmonic equivalents, capo
  offset, physical fret bounds, handedness, tuning, muted strings, fingering,
  position anchors, and no-result edge cases.
- For persistence changes, inspect schema validation, known migrations, future
  versions, quota and denial behavior, visible failures, and atomic
  import/export. Flag any false success or path that can replace valid data
  before validation completes.
- For UI changes, check keyboard operation, visible focus, accessible names,
  structured fretboard alternatives, contrast, non-colour state cues,
  dark/light themes, reduced motion, 44-pixel targets, 320-pixel layouts, and
  200% zoom.
- For PWA changes, check Workbox scope, precache completeness, same-origin
  requests, offline routes, update waiting, and visible registration or update
  failure behavior.
- Require focused tests proportional to risk: golden and negative theory
  fixtures, component or Playwright coverage, storage fault injection,
  static-export validation, Axe checks, and offline/base-path evidence where
  applicable.
- Avoid false positives for intentional v1 constraints: six-string product
  scope, no audio/accounts/i18n, and the documented TypeScript 6 alias used
  only for tools beside the native TypeScript 7 `tsc`.
- Keep findings evidence-based and specific; do not speculate beyond a changed
  code path, ask Copilot to alter comment formatting or the PR overview, or
  change merge policy or other review behavior.
