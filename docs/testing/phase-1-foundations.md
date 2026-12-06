# Phase 1 Foundations Acceptance and Test Plan

## Acceptance criteria

1. The Urdu-first shell uses logical RTL layout and local Naskh/Latin fonts, with a persistent language switch that changes both text and document direction.
2. The home shell and reusable gallery cover all components listed in guide Section 10.4 with keyboard-operable controls and accessible names.
3. One original inline SVG sprite supplies navigation icons and custom medicine-form, time, food-timing, medicine-box, emergency, speech, camera, prescription and default-medicine pictograms. The brand mark exports to the manifest-required icon sizes.
4. The manifest is installable; Android install prompting and the iOS Add to Home Screen guide are explicitly different flows. Service-worker updates require a user action; the worker never caches API responses or user health data.
5. IndexedDB schema upgrades preserve existing records, create the guide's stores and indexes, and repositories are the only application data access path.
6. Speech recognition and synthesis feature detection are shared. Unsupported APIs and runtime failures are surfaced with a typed interaction or visible text fallback.
7. Bottom navigation order is Home, Prescriptions, Alarms, Profile from right to left on every screen.
8. No medical reference data, generated patient examples, model calls, emoji or placeholder-quality artwork are introduced.
9. Automated checks cover storage migrations, locale direction and persistence, speech support/fallbacks, navigation/accessibility, PWA install metadata and responsive layout. A component gallery is captured at 360x640, 390x844 and 430x932.

## Test IDs

| Test ID            | Requirement / invariant       | Coverage                                                                               |
| ------------------ | ----------------------------- | -------------------------------------------------------------------------------------- |
| TEST-PH1-I18N-01   | NFR-03, INV-08                | Urdu/English dictionaries, direction, persistent locale and accessible language switch |
| TEST-PH1-UI-01     | NFR-03, INV-08, INV-09        | Section 10.4 component states, keyboard names, responsive widths and axe scan          |
| TEST-PH1-PWA-01    | NFR-05, INV-06                | Manifest, icon sizes, worker registration, navigation fallback and API cache exclusion |
| TEST-PH1-PWA-02    | NFR-05                        | Android install event and iOS installation instructions                                |
| TEST-PH1-PWA-03    | NFR-05                        | Explicit update action and no automatic reload while a page is active                  |
| TEST-PH1-STORE-01  | FR-11, NFR-06, INV-06         | IndexedDB v1-to-v2 migration, record preservation and repository operations            |
| TEST-PH1-SPEECH-01 | EIR-05, EIR-06, INV-08        | Recognition/synthesis feature detection, explicit unsupported errors and text fallback |
| TEST-PH1-NAV-01    | D-06, FR-12, FYP-W06, FYP-W07 | Stable RTL bottom-nav order and navigation to both Function 11 surfaces                |

Real-device installation and voice behavior on Android Chrome/iOS Safari remain required manual checks; browser automation does not substitute for those checks. Lighthouse 13.7.0 no longer exposes the removed PWA category, so Playwright verifies the installability prerequisites and the mobile Lighthouse run reports performance/accessibility/best-practices separately.

## Execution evidence

| Command                     | Result                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run verify`            | Pass: ESLint, emoji scan, Prettier check, strict TypeScript check, Vitest unit/component suite, and production build.                                                                                                                                                                                                                                                                                                      |
| `npm run test:e2e`          | Pass: 23 passed, 9 intentionally skipped across Chromium/WebKit desktop/mobile projects. Guarded platform-specific install and screenshot cases run only in their applicable browser profiles.                                                                                                                                                                                                                             |
| `npm run audit`             | Pass: 0 vulnerabilities at the configured high severity threshold.                                                                                                                                                                                                                                                                                                                                                         |
| `npm run lighthouse:mobile` | Completed against the production build with Lighthouse 13.7.0 at 360x640 simulated mobile: Performance 76, Accessibility 100, Best Practices 100. FCP 0.8 s, LCP 0.8 s, TBT 1,100 ms, CLS 0.061, Speed Index 2.8 s, TTI 3.9 s. Lighthouse warned that the host CPU was slower than expected; treat the performance score as an emulated baseline, not a device measurement. Report: `docs/testing/lighthouse-mobile.html`. |

The Playwright coverage includes an axe scan of the component gallery, manifest/icon checks, worker registration and update flows, API-cache exclusion, and offline navigation. The installability test now exercises service-worker/API-cache/offline behavior in WebKit as well as Chromium. Gallery screenshot dimensions were verified as 360x640, 390x844, and 430x932. Automated Android/iOS installation flows are simulations; real-device installation and voice behavior on Android Chrome/iOS Safari remain required manual checks.

## Follow-up audit and browser matrix

Fonts were subset using the exact Urdu/English application source glyphs, verified against the resulting font cmaps, and served with `font-display: swap`. Only the Urdu Naskh font is preloaded. The home route remains below the Section 11.5 first-route JavaScript budget:

| Metric                                          |                Before |                          After |
| ----------------------------------------------- | --------------------: | -----------------------------: |
| Lighthouse mobile Performance                   |                    76 | 70, 71 on two consecutive runs |
| LCP                                             |                 0.8 s |                          0.8 s |
| Total blocking time                             |              1,100 ms |   3,240 ms; 2,110 ms on repeat |
| First-route JavaScript (raw)                    |         493,135 bytes |                  493,135 bytes |
| First-route JavaScript (gzip, requested chunks) |         149,633 bytes |                  149,633 bytes |
| JavaScript transfer size (Lighthouse)           |         151,896 bytes |                  151,896 bytes |
| Font transfer size (Lighthouse)                 |          89,050 bytes |                   34,920 bytes |
| Font source files (Arabic + Latin)              | 52,668 + 35,820 bytes |          11,908 + 22,448 bytes |

The 149,633-byte gzip JavaScript total is below the guide's 170 KiB (`174,080` byte) budget. Performance remains below the 90 target because TBT is the dominant scored metric: the repeated audit recorded 2,110 ms TBT, 1,563 ms script evaluation, and 10 long tasks, including a 1,256 ms unattributed task and 679 ms in a shared Next.js client chunk. Lighthouse reported a slower-than-expected host CPU in both runs. LCP remained 0.8 s, CLS was 0.062 on the repeat, and there were no third-party requests. The trace indicates client hydration/runtime CPU work plus host CPU contention, not slow rendering or large transfer size. The current report contains the latest run; do not treat these emulated scores as device benchmarks.

The nine intentional Playwright skips are:

| Skipped test                            | Project          | Reason                                                              |
| --------------------------------------- | ---------------- | ------------------------------------------------------------------- |
| Gallery axe scan and screenshot capture | chromium-mobile  | Screenshot artifacts are generated once in Chromium desktop.        |
| Gallery axe scan and screenshot capture | webkit-desktop   | Screenshot artifacts are generated once in Chromium desktop.        |
| Gallery axe scan and screenshot capture | webkit-mobile    | Screenshot artifacts are generated once in Chromium desktop.        |
| Android install-prompt simulation       | chromium-desktop | `beforeinstallprompt` Android flow is exercised in Chromium mobile. |
| Android install-prompt simulation       | webkit-desktop   | Android browser prompt is not a WebKit/iOS installation flow.       |
| Android install-prompt simulation       | webkit-mobile    | Android browser prompt is not an iOS Safari installation flow.      |
| iOS Add to Home Screen instructions     | chromium-desktop | The instructions are specific to iOS Safari/WebKit.                 |
| iOS Add to Home Screen instructions     | chromium-mobile  | The instructions are specific to iOS Safari/WebKit.                 |
| iOS Add to Home Screen instructions     | webkit-desktop   | The mobile Add to Home Screen flow is exercised in WebKit mobile.   |

The WebKit-mobile iOS install instructions run, the PWA/service-worker/cache/offline test runs in all four projects, and the RTL language/navigation tests run in all four projects. No WebKit PWA, worker, or RTL coverage is skipped. The platform-specific Android prompt and iOS mobile-instruction skips above have explicit reasons.
