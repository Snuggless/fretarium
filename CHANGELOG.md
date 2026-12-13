# Changelog

All notable changes to Fretarium are documented here. The project follows
[Semantic Versioning](https://semver.org/).

## [1.0.1] - 2026-12-13

### Added

- Search-ready page titles, descriptions, canonical URLs, Open Graph and X
  preview metadata, and homepage site-name structured data
- Static `robots.txt` and `sitemap.xml`, with utility routes excluded from
  indexing
- Static-export assertions for canonical metadata, crawler files, and
  structured data

### Changed

- Serve the production app from the root of `https://fretarium.com/` while
  retaining explicit `/fretarium` sub-path build support

[1.0.1]: https://github.com/Snuggless/fretarium/releases/tag/v1.0.1

## [1.0.0] - 2026-12-10

### Added

- Pure pitch, tuning, chord-voicing, scale-position, and key-theory engines
- Generated chord voicings with filters, fingering, progression CRUD, Roman
  numerals, and supported templates
- Whole-neck and numbered scale positions with validated share links
- Three no-audio trainer modes with isolated local statistics
- Interactive circle of fifths with progression and scale destinations
- Global tuning, capo, handedness, accidental, theme, import, and export tools
- Installable, update-aware Workbox PWA with offline route precache
- WCAG 2.2 AA-oriented shared fretboard and responsive workbench shell
- Static Next.js GitHub Pages delivery below `/fretarium`
- Reproducible Node 26.15.0 and npm 12.2.3 quality toolchain
- Approved specifications, governance, release, privacy, and contributor docs

### Validation

- 230 Vitest unit/component tests; 94.38% statements and 90.25% branches across
  the covered theory/storage boundary
- 140 Playwright matrix checks plus focused PWA update and INP performance
  checks
- No automated Axe WCAG 2.2 AA violations in tested light and dark routes
- Initial home JavaScript below the 250 KiB compressed budget
- Lighthouse Performance 100, Accessibility 100, Best Practices 96, and SEO 100

Automated theory fixtures received an agent-side musical/technical review.
This release does not claim human guitarist signoff or physical-device review.

[1.0.0]: https://github.com/Snuggless/fretarium/releases/tag/v1.0.0
