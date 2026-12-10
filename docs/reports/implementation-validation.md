# v1 implementation validation

## Automated quality

| Gate               | Evidence                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Formatting         | `npm run format` passed                                                                                            |
| Lint               | `npm run lint` passed with zero warnings                                                                           |
| Strict types       | TypeScript 7.0.2 `npm run typecheck` passed                                                                        |
| Unit/component     | 230 Vitest tests passed                                                                                            |
| Coverage           | 94.38% statements, 90.25% branches, 100% functions, 94.28% lines                                                   |
| Static Pages build | Next 16.5.1 generated eight static v1 routes                                                                       |
| Static assertions  | `.nojekyll`, manifest, service worker, icons, offline route, base path, and 250 KiB budget passed                  |
| Bundle             | 229,150 bytes compressed initial home JavaScript                                                                   |
| Playwright         | 140 full-matrix checks passed on desktop Chromium, mobile Chromium, Firefox, and mobile WebKit                     |
| PWA/offline        | All v1 routes reload offline; controller, scope, registration failure, and explicit waiting update pass            |
| Accessibility      | Axe WCAG 2.2 AA passes in tested light/dark route matrix; keyboard, 320px, touch-target, and 200% zoom checks pass |
| Privacy            | Runtime request audit observed no external origin                                                                  |
| Interaction        | Focused Event Timing check passed at or below 200ms                                                                |
| Lighthouse         | 100 Performance, 100 Accessibility, 96 Best Practices, 100 SEO; about 903ms LCP and 0 CLS                          |
| Visual detector    | Impeccable detector returned no deterministic findings                                                             |

## Human and device review boundary

The music fixtures received an agent-side technical review documented in
[the theory risk-gate report](theory-risk-gates.md). The report is not
evidence of human guitarist signoff for practical ergonomics or pedagogy.

The browser matrix uses Playwright mobile Chromium and mobile WebKit profiles.
It is not evidence from physical iPhone, iPad, or Android hardware. Those human
and physical-device reviews remain explicit later release evidence.

## Release evidence links

- GitHub Actions: the final release CI run and Pages deploy are linked from the
  v1.0.0 GitHub release.
- Lighthouse reports: release workflow artifacts.
- Browser traces: Playwright artifacts are retained on failure and in CI.
- Visual captures: [desktop](../images/fretarium-home-desktop.png),
  [phone](../images/fretarium-home-mobile.png), and
  [dark trainer](../images/fretarium-trainer-mobile-dark.png).
