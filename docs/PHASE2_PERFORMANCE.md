# Phase 2 Performance Preflight

Status: Phase 2 implementation is present. The strict 130 KiB budget remains unmet, and the deployed five-run Lighthouse median is blocked until a Vercel preview URL is available.

## First-route bundle

Opt-in Webpack analysis is available with `npm run analyze:bundle`; it generated `.next/analyze/client.html`, `nodejs.html`, and `edge.html`. The production CI size check uses the standard Turbopack build and counts all first-route script and module-preload assets. The initial route includes the React/Next App Router runtime, UI shell, Urdu dictionary, PWA update provider, and i18n provider. It does not include the component gallery, speech controls, English dictionary, IndexedDB repository chunk, or PDF.js code. The install card and its hook are loaded with the profile route; the root retains only the small `beforeinstallprompt` capture store.

The strict checker reads all initial JavaScript script and module-preload assets from `.next/server/app/index.html`, excludes only `nomodule` scripts, gzips each unique asset, and fails if the total exceeds 130 KiB (133,120 bytes). It also fails if PDF.js is found in any initial asset.

| Measure                         |       Before optimization |        After optimization |
| ------------------------------- | ------------------------: | ------------------------: |
| Initial-route JavaScript (gzip) | 148,252 bytes (144.8 KiB) | 145,485 bytes (142.1 KiB) |
| Change                          |                         — |      -2,767 bytes (-1.9%) |
| 130 KiB budget                  |             133,120 bytes |  Exceeded by 12,365 bytes |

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

The current two largest framework chunks total 119,428 bytes, leaving 13,692 bytes under the cap for every other required script. Current total initial-route scripts are 145,485 bytes gzip, so all remaining scripts total 26,057 bytes. Phase 2 capture, PDF.js, and extraction modules are route-split; the home-route increase versus preflight is 768 bytes. The cap cannot be met by removing the requested noncritical features alone: reaching it requires reducing framework/runtime transfer through a broader client-boundary architecture change or an owner-approved budget change. The gate intentionally measures real transfer candidates and does not omit framework assets.

The analyzer attributes about 1.6 KiB gzip to shared UI components, 1.5 KiB to Urdu strings, 0.8 KiB to the PWA provider, and 0.7 KiB to the app shell. The English dictionary (about 1.0 KiB), IndexedDB repository modules (about 1.1 KiB), profile install flow, and gallery are split out of the initial route. Webpack analyzer output puts the PDF.js worker and core in separate assets (377,397 and 144,633 gzip bytes); the scan route's own chunk is 5,363 bytes gzip. The Turbopack size checker confirms PDF.js is absent from all first-route scripts.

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

This environment has no Vercel CLI, linked Vercel project, or deployed preview URL. To obtain the required deployed measurement, push the feature branch, import the repository in Vercel, retain the Next.js preset/default build command, deploy the branch, and pass the resulting HTTPS preview URL to the command above. It writes the five runs, medians, long-task details, and costliest scripts to `docs/testing/phase2-lighthouse-five-run.json`. The 130 KiB gate also remains red; do not loosen it or claim the performance target is met.
