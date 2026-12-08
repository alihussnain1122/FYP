# Phase 2 Performance Preflight

Status: Phase 2 implementation is present. Per the owner's approval, the first-route gzip gate is the guide's 170 KiB recommendation; the deployed five-run Lighthouse median remains blocked until a Vercel preview URL is available.

## First-route bundle

Opt-in Webpack analysis is available with `npm run analyze:bundle`; it generated `.next/analyze/client.html`, `nodejs.html`, and `edge.html`. The production CI size check uses the standard Turbopack build and counts all first-route script and module-preload assets. The initial route includes the React/Next App Router runtime, UI shell, Urdu dictionary, PWA update provider, and i18n provider. It does not include the component gallery, speech controls, English dictionary, IndexedDB repository chunk, or PDF.js code. The install card and its hook are loaded with the profile route; the root retains only the small `beforeinstallprompt` capture store.

The strict checker reads all initial JavaScript script and module-preload assets from `.next/server/app/index.html`, excludes only `nomodule` scripts, gzips each unique asset, and fails if the total exceeds 170 KiB (174,080 bytes). It also fails if PDF.js is found in any initial asset. The owner superseded the earlier 130 KiB cap because React and Next.js account for most of the initial transfer; no further framework-code reduction is required. Lazy-loading of PDF.js and noncritical UI remains.

| Measure                         |       Before optimization |        After optimization |
| ------------------------------- | ------------------------: | ------------------------: |
| Initial-route JavaScript (gzip) | 148,252 bytes (144.8 KiB) | 145,485 bytes (142.1 KiB) |
| Change                          |                         — |      -2,767 bytes (-1.9%) |
| Guide 170 KiB budget            |             174,080 bytes |    Within by 28,595 bytes |

After preflight optimization, before Phase 2 UI additions, the emitted route assets were:

| Asset role                                               | Gzip bytes |
| -------------------------------------------------------- | ---------: |
| React DOM client and Next app bootstrap (`3f59…`)        |     72,081 |
| React Server Components client and App Router (`2kdit…`) |     47,411 |
| Shared route/UI client chunk (`0hq8…`)                   |     11,076 |
| App Router/layout chunk (`2mq…`)                         |      7,681 |
| Turbopack runtime                                        |      4,165 |
| Next global error boundary/styles                        |      1,979 |
| Home page module                                         |        324 |

The current two largest framework chunks total 119,428 bytes. Current total initial-route scripts are 145,485 bytes gzip, within the approved 174,080-byte cap by 28,595 bytes. Phase 2 capture, PDF.js, and extraction modules are route-split; the home-route increase versus preflight is 768 bytes. The gate intentionally measures real transfer candidates and does not omit framework assets.

The analyzer attributes about 1.6 KiB gzip to shared UI components, 1.5 KiB to Urdu strings, 0.8 KiB to the PWA provider, and 0.7 KiB to the app shell. The English dictionary (about 1.0 KiB), IndexedDB repository modules (about 1.1 KiB), profile install flow, and gallery are split out of the initial route. Webpack analyzer output puts the PDF.js worker and core in separate assets (377,397 and 144,633 gzip bytes); the scan route's own chunk is 5,363 bytes gzip. The Turbopack size checker confirms PDF.js is absent from all first-route scripts.

## Phase 4.1 bundle measurement follow-up

The reported 168.8 KiB value came from a manifest measurement that included 38.6 KiB of conditional legacy-polyfill files. The earlier 146.6 KiB measurement used a different emitted asset set, so the apparent increase was not a like-for-like comparison. Next conditionally loads legacy polyfills only for browsers that need them; the standard production gate now excludes `polyfillFiles` and measures the modern root-route JavaScript.

Source inspection found unnecessary initial-route import edges: the Home route statically imported its alarm/storage repository, locale defaults synchronously referenced the English dictionary, and Profile statically imported the Voice check, Alarm check, and installation cards. Home now loads its repository after mount; locale-specific initial messages are server-selected and English is dynamically loaded; Profile cards are dynamically imported. The current standard production build measures 133,302 bytes (130.2 KiB) gzip, 16,854 bytes (16.4 KiB) below the earlier 150,156-byte (146.6 KiB) result and 40,778 bytes below the approved 170 KiB budget. The main contributors are React/Next runtime and router chunks (72,017 and 47,411 bytes gzip); the remaining route chunks are 7,681, 4,165, and 2,028 bytes. PDF.js is rejected if found in any measured initial asset.

The opt-in Webpack analyzer remains useful for module attribution, but its transfer total must not be reported as the standard Turbopack production budget measurement. The current report does not include a deployed Lighthouse five-run median; the preview URL is still required.

## Lighthouse evidence

Phase 1 recorded mobile Performance scores between 70 and 76. Its post-font-subsetting repeat runs reported LCP 0.8 s, JavaScript transfer 151,896 bytes, and font transfer 34,920 bytes. Urdu and Latin font source files remain glyph-subsetted (11,908 and 22,448 bytes), use `font-display: swap`, and preload only the critical Urdu font.

The single local Phase 1 diagnostic (before Phase 2) reported:

| Metric              | Local diagnostic |
| ------------------- | ---------------: |
| Performance         |               70 |
| Accessibility       |              100 |
| Best Practices      |              100 |
| LCP                 |           904 ms |
| TBT                 |         2,905 ms |
| JavaScript transfer |    149,468 bytes |
| Font transfer       |     34,920 bytes |

This is a local single run, not a deployed five-run median. A repeat local diagnostic after Phase 2 changes reported:

| Metric              | Phase 1 local | Phase 2 first local | Phase 2 latest local |
| ------------------- | ------------: | ------------------: | -------------------: |
| Performance         |            70 |                  68 |                   70 |
| Accessibility       |           100 |                 100 |                  100 |
| Best Practices      |           100 |                 100 |                  100 |
| LCP                 |        904 ms |            1,066 ms |               800 ms |
| TBT                 |      2,905 ms |            3,670 ms |             3,710 ms |
| JavaScript transfer |     149,468 B |           150,381 B |            150,381 B |
| Font transfer       |      34,920 B |            34,920 B |             34,920 B |

The latest Phase 2 result remains a local single run, not the requested deployed five-run median. TBT, not LCP or font transfer, is the limiting metric. In this repeat, Lighthouse reported a 2,811 ms unattributable long task, a 659 ms task in the React DOM/Next bootstrap chunk `06u3fo34cc4ga.js`, 219 ms and 164 ms unattributable tasks, a 149 ms document task, and a 124 ms task in the same React DOM/Next chunk. Boot-up attribution measured about 1,090 ms in `06u3…`, 422 ms in the App Router/RSC chunk `2kdit…`, 693 ms in the document, and 3,617 ms unattributable (only 39 ms scripting). The lab run is CPU-constrained and includes a large unattributable interval; do not treat it as representative device timing.

The five-run runner is:

```powershell
npm run lighthouse:five -- https://<your-vercel-preview-url>
```

This environment has no Vercel CLI, linked Vercel project, or deployed preview URL. To obtain the required deployed measurement, push the feature branch, import the repository in Vercel, retain the Next.js preset/default build command, deploy the branch, and pass the resulting HTTPS preview URL to the command above. It writes the five runs, medians, long-task details, and costliest scripts to `docs/testing/phase2-lighthouse-five-run.json`. The bundle gate passes under the restored guide budget; do not claim the Lighthouse performance target is met based on this local single run.
