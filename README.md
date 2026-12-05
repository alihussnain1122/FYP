# Rehbar e Sehat

Rehbar e Sehat is an Urdu-first Progressive Web App project scaffolded from the approved design sources. This Phase 0 package contains documentation, a minimal App Router shell, and quality tooling only. It does not contain medical seed data or integrate a model or OCR provider.

## Requirements

- Node.js 20.9 or later
- npm 10 or later

## Setup

```powershell
npm ci
npx playwright install chromium webkit
```

`.env.example` lists variable names only. Copy the names required by a future approved provider setup into a local `.env.local`; never commit environment values.

## Development

```powershell
npm run dev
npm run build
npm run start
```

## Quality checks

```powershell
npm run lint
npm run lint:emoji
npm run format:check
npm run typecheck
npm run test
npm run test:e2e
npm run audit
```

The Playwright projects cover Chromium and WebKit on desktop and mobile viewports. CI installs the matching browsers and runs the same checks on every pull request. `npm run verify` runs linting, the emoji check, formatting, type-checking, unit/component tests, and a production build.

## Scope and safety

Follow `docs/AGENT_GUIDE.md` and `docs/spec/design-document.pdf`. Do not add product behavior until Phase 1 is approved. No medical reference data, interaction rules, dose limits, or red-flag phrases are authored in this scaffold. The clinical reviewer is `TBD (owner to assign a doctor or pharmacist)`. The model is developed separately; this project must not integrate Gemini, Qwen, Reducto, or another third-party model.
