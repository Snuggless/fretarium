# Fretarium

![Fretarium banner showing a stylized six-string fretboard](docs/assets/fretarium-banner.svg)

[![Quality](https://github.com/Snuggless/fretarium/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Snuggless/fretarium/actions/workflows/ci.yml)
[![Deploy Pages](https://github.com/Snuggless/fretarium/actions/workflows/pages.yml/badge.svg?branch=main)](https://github.com/Snuggless/fretarium/actions/workflows/pages.yml)
[![Live site](https://img.shields.io/badge/live_site-open-1f6feb)](https://snuggless.github.io/fretarium/)
[![License: MIT](https://img.shields.io/badge/license-MIT-2ea043)](LICENSE)

Privacy-first, offline guitar theory for the modern fretboard.

[Open Fretarium](https://snuggless.github.io/fretarium/) ·
[Requirements](docs/specs/requirements.md) ·
[Design](docs/specs/design.md) ·
[Task plan](docs/specs/tasks.md)

## What it is

Fretarium is a static, mobile-first workbench for six-string guitar. It derives
music-theory results from the active tuning, capo, and authored formulas; it
does not load a copied chord-shape library or send practice data to a service.

The v1 product includes:

- Algorithmically generated chord voicings and saved progressions
- Whole-neck scales and degree-anchored numbered positions
- An interactive circle of fifths and key explorer
- Three no-audio fretboard trainer modes with local progress
- Standard, Drop D, DADGAD, Open G, Open D, half-step-down, and custom tunings
- Global capo, handedness, accidental, and light/dark/system appearance
- Validated JSON import/export and versioned local-only persistence
- Offline PWA behavior under a GitHub Pages sub-path

## Screenshots

![Fretarium workbench on desktop](docs/images/fretarium-home-desktop.png)

![Fretarium workbench on a phone](docs/images/fretarium-home-mobile.png)

![Fretarium note trainer in dark mode](docs/images/fretarium-trainer-mobile-dark.png)

## Privacy

Fretarium has no backend, account, analytics, cookie, telemetry, advertising,
fingerprinting, or third-party runtime data request. Settings, progressions,
and trainer statistics remain in the current browser under the
`fretarium:state` local-storage namespace. Browser data is not synchronized
between devices.

The production application uses system fonts and original local assets. No
remote font, image, audio, API, or service is required. See
[Privacy](docs/privacy.md) for the release policy.

## Local development

Use the versions committed in `.nvmrc`, `package.json`, and `package-lock.json`.
No environment secret is required.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

The local preview uses an empty base path. To mirror GitHub Pages:

```bash
npm run build:pages
NEXT_PUBLIC_BASE_PATH=/fretarium npm run preview
```

On PowerShell:

```powershell
$env:NEXT_PUBLIC_BASE_PATH="/fretarium"
npm run preview
```

## Quality commands

| Command                   | Purpose                                         |
| ------------------------- | ----------------------------------------------- |
| `npm run lint`            | ESLint with zero warnings                       |
| `npm run typecheck`       | Strict TypeScript 7 check                       |
| `npm test`                | Vitest and Testing Library unit/component tests |
| `npm run test:coverage`   | Coverage with V8                                |
| `npm run build`           | Root static export and postbuild validation     |
| `npm run build:pages`     | `/fretarium` static export                      |
| `npm run e2e`             | Playwright browser suites                       |
| `npm run lighthouse`      | Mobile Lighthouse assertions and reports        |
| `npm run format`          | Prettier verification                           |
| `npm run validate:static` | Exported-tree path assertions                   |

## Stack

Next.js 16.5.1 App Router, React 19.3.1, strict TypeScript 7.0.2, Tailwind CSS
4.3.5, Vitest 5.1.2, Testing Library 16.3.3, Playwright 1.65.2, Axe Playwright
4.14.1, and Workbox 7.4.1. GitHub Actions builds the fully static `out`
directory and deploys it with official Pages actions.

TypeScript 7 currently has no programmatic API. The
`@typescript/typescript6` alias is used only by typescript-eslint, while
`@typescript/native` supplies the project's TypeScript 7.0.2 `tsc` binary. See
[the tooling decision](docs/tooling.md).

## Browser support

The v1 release target is the latest two major versions of Chrome, Edge,
Firefox, iOS Safari, and Android Chrome. Mobile layouts are tested at 320 CSS
pixels and at 200% zoom.

## Roadmap

Deferred work is intentionally documented in [Later](docs/later.md). It
includes 7/8-string product UI, a microphone tuner, metronome, audio playback,
backing tracks, print/PDF, accounts or synchronization, and a tab editor.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md),
and [SECURITY.md](SECURITY.md). Small maintainer-reviewed tasks carry the
`good first issue` label.

## Licence

Fretarium is available under the [MIT License](LICENSE).
