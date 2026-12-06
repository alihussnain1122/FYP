# Rehbar e Sehat

Rehbar e Sehat is an Urdu-first Progressive Web App scaffolded from the approved design sources. Phase 1 provides the UI foundation, PWA shell, local profile preferences, shared speech controls, and storage schema. Phase 2 adds local prescription capture and preprocessing, the server-side extraction boundary, voting, and deterministic safety checks. Clinical seed data remains empty and pending review; this repository does not integrate a model or OCR provider.

## Requirements

- Node.js 22.19 or later
- npm 10 or later

## Setup

```powershell
npm ci
npx playwright install chromium webkit
```

`.env.example` contains variable names only. In development the mock provider is the default. Set `MODEL_PROVIDER=mock` in a production demo to show the required “Demonstration data” label. The custom provider is an offline stub and throws `ModelNotConfiguredError`; do not add provider credentials until an owner-approved adapter is implemented. Never commit secrets or real health data.

## Development

```powershell
npm run dev
npm run build
npm run start
```

The component gallery is available at `/design` in development only. Browser tests capture its first viewport at 360x640, 390x844, and 430x932 into `docs/design/`.

## Quality checks

```powershell
npm run lint
npm run lint:emoji
npm run format:check
npm run typecheck
npm test
npm run test:e2e
npm run audit
npm run verify
npm run check:first-route-size
npm run check:production-fixtures
npm run analyze:bundle
```

Playwright tests cover Chromium and WebKit desktop/mobile profiles and run axe checks. `npm run verify` runs linting, the emoji check, formatting, type-checking, unit/component tests, and a production build. CI runs the strict first-route budget and production-fixture checks after building. The 130 KiB first-route budget is currently unmet, so that CI check fails until the bundle is reduced.

The `/scan` screen preprocesses camera/gallery images and the first PDF page on-device, strips metadata by re-encoding, and stores the temporary image in IndexedDB. Nothing is sent until the user explicitly starts extraction. `/api/extract` streams progress and typed errors; the custom provider is not configured in this repository. `/api/safety` returns `not_checked` while the required clinical data is missing or unreviewed. Do not interpret that status as “no issues found.”

For the mobile Lighthouse report, first build and start the production server:

```powershell
npm run build
npm run start
```

In another terminal, run:

```powershell
npm run lighthouse:mobile
```

The report is written to `docs/testing/lighthouse-mobile.html`. Lighthouse 13 no longer includes a PWA/installability category; manifest, icon, service-worker, cache, and offline-shell prerequisites are checked by Playwright instead. Real Android Chrome and iOS Safari installation still require device verification.

For five mobile Lighthouse runs against a deployed Vercel preview, import the GitHub repository into Vercel, keep the Next.js preset and default `npm run build` command, deploy the `feat/phase-2-extraction` branch, then run:

```powershell
npm run lighthouse:five -- https://<your-vercel-preview-url>
```

The script writes medians and per-run long-task/script details to `docs/testing/phase2-lighthouse-five-run.json`. Do not substitute localhost results for the deployed median.

## Scope and safety

Follow `docs/AGENT_GUIDE.md` and `docs/spec/design-document.pdf`. The model is developed separately; this project must not integrate Gemini, Qwen, Reducto, or another third-party model. Do not invent medical reference data, interactions, dose limits, or red-flag phrases. The clinical reviewer remains `TBD (owner to assign a doctor or pharmacist)`. Phase 2 requires explicit owner approval.
