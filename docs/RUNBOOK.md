# Runbook

## Local development

1. Install Node.js 22.19+ and run `npm ci`.
2. Copy `.env.example` to `.env.local`; use `MODEL_PROVIDER=mock` for deterministic scenarios.
3. Run `npm run dev`, then open `http://localhost:3000`.
4. Install Playwright browsers with `npx playwright install chromium webkit`.
5. Run `npm run verify`, `npm run test:e2e`, `npm run audit`, and `npm run check:first-route-size`.

## Environment variables

| Name                   | Purpose                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `MODEL_PROVIDER`       | `mock` for fixtures or `custom` for the custom stub. Defaults to mock outside production and custom in production.  |
| `CUSTOM_MODEL_URL`     | Reserved custom adapter setting; the current stub does not make requests.                                           |
| `CUSTOM_MODEL_API_KEY` | Server-only reserved credential; the current stub does not use it or make requests. Never expose it to client code. |
| `LIGHTHOUSE_URL`       | Optional HTTPS deployment URL for Lighthouse scripts.                                                               |

No actual model endpoint integration exists. Do not configure production secrets until an owner-approved adapter is implemented.

## Vercel deployment

Deploy using the approved Vercel project and HTTPS. Configure environment variables server-side only. For a demonstration, set `MODEL_PROVIDER=mock`; production otherwise defaults to the unconfigured custom stub and returns provider-unavailable results. After deployment verify `/api/health`, security headers, `/sw.js` content type and root scope, offline shell behavior, and mobile Lighthouse.

Run five deployed Lighthouse samples with:

```powershell
npm run lighthouse:five -- https://<deployment-host>
```

Attach the output and deployment revision to the evaluation evidence. Local Lighthouse results are diagnostic, not deployed evidence.

## Rate limiting

Routes use a `RateLimiter` interface backed by `InMemoryRateLimiter`. Counters are process-local, reset on restart, and are not shared across serverless instances. This is best-effort abuse control, not a distributed quota. No shared-store backend is enabled; health data must never be sent to a limiter store. See `PH5-02` in [DECISIONS.md](./DECISIONS.md).

## Reviewed medicine seed-data handoff

The owner/dataset team supplies reviewed data to `src/data/medicine-reference.seed.json` and `src/data/interaction-rules.seed.json`, following `src/data/medical-seeds.schema.json`. Each file requires `status`, `source`, `reviewed_by`, and `reviewed_on`. Synthetic fixtures belong only in tests. Run `npm run check:medical-seeds`; the production policy also rejects pending data unless demonstration/not-checked behavior remains active. This repository supplies no clinical facts.

## Diagnostics and limits

- Alarm scheduling requires a running browser context. A closed browser cannot execute the ring scheduler; overdue alarms are reconciled on resume. OS notification delivery depends on platform and permission.
- Urdu speech availability varies by device. Capability checks are local and are not uploaded.
- Log route, status, duration, and non-sensitive error code only. Never log request bodies, prescription text, image bytes, chat text, or IP addresses.
- The service worker bypasses `/api/` and must not cache health responses.

If offline behavior fails, inspect the browser registration error, `/sw.js` response content type/scope, and deployed headers. If the custom provider is unconfigured, use mock mode or implement the approved server-side adapter; do not silently substitute another model.
