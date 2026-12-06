# Changelog

## Unreleased — Phase 1 Foundations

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

### Deferred

- Medical reference data, extraction, scan/chat/alarm feature flows, model integration, and unsupported profile fields remain out of scope for Phase 1.
- Fluent Urdu review, owner design approval, real Android/iOS device checks, and Phase 2 authorization remain outstanding.
