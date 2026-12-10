# Rehbar e Sehat

Urdu-first, local-first Progressive Web App for prescription review, confirmed-medicine alarms, box verification, and grounded prescription questions. This is a demonstration application, not medical advice or a clinically validated medical device.

## Requirements and setup

- Node.js 22.19 or newer, npm 10+, and the checked-in lockfile.

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Development defaults to deterministic mock scenarios. Clinical reference and interaction seed files are empty and pending review; safety remains explicitly not checked until reviewed data is supplied.

## Quality and test commands

| Command                                                      | Purpose                                                      |
| ------------------------------------------------------------ | ------------------------------------------------------------ |
| `npm run lint`                                               | ESLint, alarm-creation guard, logical-direction rule         |
| `npm run lint:emoji`                                         | Reject emoji characters                                      |
| `npm run format:check`                                       | Prettier validation                                          |
| `npm run typecheck`                                          | Strict TypeScript check                                      |
| `npm test`                                                   | Vitest unit and component suite                              |
| `npm run test:e2e`                                           | Playwright Chromium/WebKit desktop/mobile                    |
| `npm run verify`                                             | Lint, emoji, format, typecheck, unit tests, production build |
| `npm run audit`                                              | Dependency audit                                             |
| `npm run check:first-route-size`                             | First-route gzip size gate                                   |
| `npm run test:e2e:production-pwa`                            | Production service-worker, security and scheduler checks     |
| `npm run lighthouse:mobile`                                  | Local production Lighthouse run                              |
| `npm run lighthouse:five -- https://your-deployment.example` | Five-run median for deployed HTTPS                           |

Install browsers with `npx playwright install chromium webkit`. See [RUNBOOK.md](./docs/RUNBOOK.md) for deployment, environment, seed-data, and diagnostic instructions.

## Boundaries

- Prescription, alarm, and chat data stay in browser storage. API routes process only data needed for an individual request and do not persist health data.
- The model is developed separately. Only provider interfaces, deterministic mock providers, and an unconfigured custom-provider stub are included. No third-party model or OCR provider is integrated.
- Closed-app exact-time alarm delivery is not guaranteed. Physical-device checks remain a team task.

## Documentation

See [API.md](./docs/API.md), [ARCHITECTURE.md](./docs/ARCHITECTURE.md), [DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md), [TRACEABILITY.md](./docs/TRACEABILITY.md), [Software Testing Document](./docs/testing/Software-Testing-Document.md), and [DEMO.md](./docs/DEMO.md).
