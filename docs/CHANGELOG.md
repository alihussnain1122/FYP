# Changelog

## v0.1.0-foundations — Phase 1 Foundations

### Added

- Urdu-first responsive app shell, persisted Urdu/English locale switch, RTL navigation in the owner-approved right-to-left order, design tokens, self-hosted fonts, and accessible Section 10.4 components.
- One inline SVG pictogram sprite and custom brand mark exported as 192px, 512px, maskable 512px, and Apple touch 180px assets.
- Installable PWA manifest, Android `beforeinstallprompt` flow, iOS Add to Home Screen steps, explicit update action, and a versioned offline shell that does not cache API responses.
- IndexedDB v2 schema with required stores/indexes and a local profile repository.
- Shared speech service with Urdu/English feature detection, visible typed fallback, and playback fallback.
- Development-only component gallery and review screenshots at 360x640, 390x844, and 430x932.
- Focused unit, component, E2E, axe, manifest, and offline/service-worker checks; Lighthouse mobile audit tooling.
- Glyph-subset self-hosted Urdu/Latin fonts, retained `font-display: swap`, and preload only the critical Urdu font; documented measured Lighthouse byte and score results.
- WebKit now runs the same service-worker, API-cache-exclusion, and offline-navigation assertions as Chromium.

## Unreleased — Phase 2 extraction pipeline

### Added

- Client-side camera/gallery image and PDF first-page preprocessing, JPEG re-encoding, EXIF removal, clarity checks, temporary on-device capture storage, and a spoken retake loop.
- `/api/extract` SSE progress and typed error events, bounded parallel provider calls, runtime response validation, rate limiting, timeouts, retries, and a circuit breaker.
- `VisionProvider` and `ReasoningProvider` interfaces, an offline mock and custom-provider stub, and test-only Section 8.6 scenarios.
- `PredictionComparator` voting limited to Table 4.5's quantity, frequency, and food fields, with property-based tests; deterministic safety checking and `/api/safety`.
- Urdu/English extraction progress, spoken status, a production demonstration label for mock mode, and INV-10 handling for missing or unreviewed medical data.
- Synthetic-only test fixtures and a production-output scan that rejects fixture markers.
- Phase 2 owner conditions: restore the 170 KiB first-route budget, null/flag disagreeing non-voted fields, add the slow-provider percentile harness, privacy write/log assertions, and temporary-capture deletion on discard or retake rejection.
- Opt-in bundle analysis, a strict first-route gzip checker set to the guide's 170 KiB budget (owner-approved), and a five-run Lighthouse command for a deployed HTTPS preview.
- Deferred English dictionary and IndexedDB repository loading, with speech controls and the installation flow split from the initial home-route bundle.

### Performance gate status

- The Phase 2 first-route JavaScript measured 145,485 bytes gzip, within the guide's 170 KiB budget. PDF.js remains excluded from the initial route through lazy loading.
- A deployed five-run Lighthouse median is pending a Vercel preview URL. Local runs are diagnostic only.

### Deferred

- Clinical reference, interaction, and plausibility seed data remain empty and `pending_clinical_review`; no model integration is included.
- Review of drafted Urdu strings, clarity-threshold review, hosting-plan confirmation, real-device checks, and deployed performance evidence remain outstanding.

## Unreleased — Phase 3 review and alarms

### Added

- F6 prescription review with editable fields, low-confidence resolution, validation, spoken review, warning acknowledgement, reject/discard, and atomic confirmation.
- Explicit tap and spoken acknowledgement when safety is `not_checked`; the status remains visible on confirmed prescriptions and alarm surfaces.
- F7 frequency parsing, schedule preferences, editable alarm times, duration-derived dates, optional local medicine-box photos, and confirmed-only alarm creation.
- F8 absolute-time reconciliation, local notifications, wake-lock support where available, Taken/Snooze actions, repeat/missed handling, and persistent dose logs.
- Saved-prescription search/details/delete and alarm count/list/toggle/edit flows; prescription deletion removes linked alarms/photos while retaining append-only dose history.
- Urdu ring-screen screenshots at 360x640, 390x844, and 430x932, plus an Android Chrome/iPhone Safari real-device checklist.
- Dedicated ring-route spacing keeps both response actions visible at all three screenshot viewports.
- Idempotent IndexedDB upgrade checks that restore missing stores and indexes while preserving existing records.
- Visible extraction errors that remain visible when Urdu speech is unavailable, rather than being replaced by the speech fallback notice.

### Validation and limitations

- `npm run verify`: passed lint, emoji scan, formatting, typecheck, 90 unit tests, and production build.
- `npm run test:e2e`: 51 passed, 9 intentional platform/project skips, no failures. The Phase 3 review/alarm journey passed on Chromium and WebKit desktop/mobile; axe ran for review/ring in Chromium projects.
- `npm run audit`: zero vulnerabilities.
- `npm run check:first-route-size`: 148,812 bytes gzip (145.3 KiB), under the 170 KiB gate.
- Physical-device alarm delivery and deployed Lighthouse results remain unverified; browser emulation does not prove background delivery.
