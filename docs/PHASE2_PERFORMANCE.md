# Phase 2 Performance Preflight

Status: performance work attempted; the 130 KiB budget and deployed five-run Lighthouse requirement remain blocked. No Phase 2 feature code has started.

## First-route bundle

Opt-in Webpack analysis is available with `npm run analyze:bundle`. For module attribution, the current Next.js Turbopack analyzer snapshot was exported for `/`. The initial route includes the React/Next App Router runtime, UI shell, Urdu dictionary, PWA update provider, and i18n provider. It does not include the component gallery, speech controls, English dictionary, IndexedDB repository chunk, or PDF.js code. The install card and its hook are loaded with the profile route; the root retains only the small `beforeinstallprompt` capture store.

The strict checker reads all initial JavaScript script and module-preload assets from `.next/server/app/index.html`, excludes only `nomodule` scripts, gzips each unique asset, and fails if the total exceeds 130 KiB (133,120 bytes). It also fails if PDF.js is found in any initial asset.

| Measure                         |       Before optimization |        After optimization |
| ------------------------------- | ------------------------: | ------------------------: |
| Initial-route JavaScript (gzip) | 148,252 bytes (144.8 KiB) | 144,717 bytes (141.3 KiB) |
| Change                          |                         — |      -3,535 bytes (-2.4%) |
| 130 KiB budget                  |             133,120 bytes |  Exceeded by 11,597 bytes |

After optimization, the emitted route assets are:

| Asset role                                               | Gzip bytes |
| -------------------------------------------------------- | ---------: |
| React DOM client and Next app bootstrap (`3f59…`)        |     72,081 |
| React Server Components client and App Router (`2kdit…`) |     47,411 |
| Shared route/UI client chunk (`0hq8…`)                   |     11,076 |
| App Router/layout chunk (`2mq…`)                         |      7,681 |
| Turbopack runtime                                        |      4,165 |
| Next global error boundary/styles                        |      1,979 |
| Home page module                                         |        324 |

The two largest framework chunks total 119,492 bytes, leaving 13,628 bytes under the cap for every other required script. The other initial scripts currently total 25,225 bytes. The cap therefore cannot be met through removing the specified noncritical features alone; meeting it requires reducing the client runtime footprint through a broader client-boundary architecture change or an owner-approved budget change. The gate intentionally measures actual transfer candidates and does not omit framework assets.

The analyzer attributes about 1.6 KiB gzip to shared UI components, 1.5 KiB to Urdu strings, 0.8 KiB to the PWA provider, and 0.7 KiB to the app shell. The English dictionary (about 1.0 KiB), IndexedDB repository modules (about 1.1 KiB), profile install flow, and gallery are split out of the initial route. PDF.js is absent from application imports and is guarded by the checker for later dynamic loading.

## Lighthouse evidence

Phase 1 recorded mobile Performance scores between 70 and 76. Its post-font-subsetting repeat runs reported LCP 0.8 s, JavaScript transfer 151,896 bytes, and font transfer 34,920 bytes. Urdu and Latin font source files remain glyph-subsetted (11,908 and 22,448 bytes), use `font-display: swap`, and preload only the critical Urdu font.

One diagnostic run against the current local production build reported:

| Metric              | Local diagnostic |
| ------------------- | ---------------: |
| Performance         |               70 |
| Accessibility       |              100 |
| Best Practices      |              100 |
| LCP                 |           904 ms |
| TBT                 |         2,905 ms |
| JavaScript transfer |    149,468 bytes |
| Font transfer       |     34,920 bytes |

This is a local single run, not the requested deployed five-run median. It is diagnostic evidence only. TBT, not LCP or font transfer, dominates the low score. The longest tasks were 2,090 ms unattributable, 751 ms in `3b2e…` (Next global error/error-style modules), 261 ms from the document, and 163 ms in `3f59…` (primarily React DOM client). Lighthouse also attributed 585 ms script evaluation to `3f59…` and 240 ms to `2kdit…` (Next App Router/RSC client). The large unattributable interval and the prior Lighthouse slow-host-CPU warning mean these emulated results should not be treated as representative device timing.

The five-run runner is:

```powershell
npm run lighthouse:five -- https://<your-vercel-preview-url>
```

This environment has no Vercel CLI, linked Vercel project, or deployed preview URL. To obtain the required deployed measurement, push the feature branch, import the repository in Vercel, retain the Next.js preset/default build command, deploy the branch, and pass the resulting HTTPS preview URL to the command above. It writes the five runs, medians, long-task details, and costliest scripts to `docs/testing/phase2-lighthouse-five-run.json`.
