# Architecture

## Runtime shape

```text
Browser UI (Next.js App Router)
  |-- capture/review/safety/schedule/alarms/verify/chat/profile
  |-- local IndexedDB repositories (prescriptions, alarms, chat, profile)
  |-- browser camera, speech, notification, wake-lock APIs
  |-- service worker: shell/static assets only; /api/* bypass
  |
  +--> same-origin API routes
         |-- validation, size bounds, rate limiter, red-flag/grounding/safety logic
         |-- VisionProvider / ReasoningProvider boundary
                 |-- deterministic mock provider
                 +-- custom provider stub (unconfigured; no network request)
```

Dependencies flow from presentation to application/domain helpers and from API handlers to server-side provider contracts. Presentation does not import server implementation code. Browser health data remains in local repositories; route request/response bodies are not persisted.

## Provider boundary

The model is built separately. Only the `VisionProvider` and `ReasoningProvider` interfaces, deterministic mock, and unconfigured custom-provider stub are in scope. No Gemini, Qwen, Reducto, third-party model, or OCR service is integrated. Custom endpoint fields are reserved settings only; the stub does not perform requests.

## Security and privacy

- `proxy.ts` creates a request nonce and applies CSP and security headers; production policy excludes `unsafe-inline` scripts and sets `frame-ancestors 'none'`.
- Routes validate body shape/size and use an interface-backed process-local limiter.
- Rate limit keys are salted hashes. No shared-store service is configured.
- The service worker bypasses `/api/` and does not cache health responses.
- The optional usability mode is off by default and stores only whitelisted screen visits and elapsed time locally; explicit export downloads a local JSON file.
- Medical seed files stay empty/pending until owner-supplied clinical review data passes schema and build-policy checks.

## Persistence

IndexedDB repositories own prescription, alarm, dose, chat, verification, and profile records. The test/diagnostic flow uses transient local state and does not create persisted alarm records. Closed-app alarms are not guaranteed: scheduler recovery occurs when the application resumes.

## Performance and delivery

The first-route size is checked by `scripts/check-first-route-size.mjs` against the approved 170 KiB gzip ceiling. PDF.js and noncritical Profile cards are deferred. Deployed Lighthouse results must be run on the Vercel deployment and recorded separately from local metrics.

## Source mapping

The five-layer boundary and data model derive from `docs/AGENT_GUIDE.md` Section 5.1 and design figures 4.2, 4.9, 4.10, and 4.11. Decisions are recorded in `docs/DECISIONS.md`.
