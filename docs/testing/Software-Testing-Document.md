# Software Testing Document v1.0

## Document control

The base revision is `3c941a0`; this working tree is uncommitted and has no current commit hash. Test run date: 2026-12-09 (machine date; verify against CI metadata before release).

## Test plan and strategy

Use Vitest for domain, provider, storage, privacy, and component cases; Playwright for Chromium/WebKit desktop/mobile; axe for automated accessibility; production-build tests for CSP, service worker, and alarm scheduling; npm audit and secret/client-bundle scans for security. Use synthetic fixtures only. Manual clinical-data review, Urdu review, device accessibility, installed-PWA, and real-alarm checks remain team-owned.

## Environments

| Environment                              | Use                                            | Evidence status                               |
| ---------------------------------------- | ---------------------------------------------- | --------------------------------------------- |
| Windows local, Node 22.19+, npm lockfile | Development, unit tests, build, Playwright     | Current working session                       |
| GitHub Actions, Ubuntu, Node 24          | Pull-request gates                             | Workflow configured; current run not recorded |
| Vercel HTTPS deployment                  | Lighthouse, headers, service worker            | Deployment evidence pending                   |
| Android Chrome / iOS Safari devices      | Installed PWA, screen readers, alarm and voice | To be executed by the team                    |

## Requirement-to-test matrix

| Test ID from guide                    | Requirement                         | Test coverage                                                                                                                                     |
| ------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| TEST-FR-01 to 04                      | FR-01 to FR-04                      | Capture inputs, extraction, voting, editing and rescan; extraction E2E and unit suites.                                                           |
| TEST-FR-03                            | FR-03, OBJ-05                       | Voting invariants and randomized properties.                                                                                                      |
| TEST-FR-05, 06                        | FR-05, FR-06, OBJ-06                | Safety warnings, acknowledgements and re-check.                                                                                                   |
| TEST-FR-07, 08, 12                    | FR-07, FR-08, FR-12, NFR-04, OBJ-07 | Confirmed-only alarm creation, schedule, ring, snooze/repeat, deletion and management.                                                            |
| TEST-FR-09                            | FR-09, OBJ-08                       | Box match, strength, prescription membership, readability and expiry cases.                                                                       |
| TEST-FR-10                            | FR-10, OBJ-09                       | Grounding, off-topic fallback, offline, red flags and model failure.                                                                              |
| TEST-DATA-01                          | DIR-01, NFR-06                      | Data fields, persistence boundary and privacy checks.                                                                                             |
| TEST-NFR-02                           | NFR-02                              | Slow-provider first-event and completion latency harness.                                                                                         |
| TEST-NFR-03                           | NFR-03                              | Usability protocol; manual execution pending.                                                                                                     |
| TEST-NFR-05                           | NFR-05                              | Device/browser matrix; manual execution pending.                                                                                                  |
| TEST-SEC-01 to 06                     | SEC-01 to SEC-06                    | Provider boundary, no server retention/logging, alarm gate, deterministic safety/grounding, research controls.                                    |
| TEST-RATE-LIMIT-01                    | Guide Section 12                    | In-memory limiter bounds, expiry, capacity, interface substitution, and salted-key boundary.                                                      |
| TEST-PWA-01                           | PWA                                 | Install/update/standalone/offline shell; browser and device evidence are separate.                                                                |
| TEST-A11Y-01                          | NFR-03, Section 10.8                | axe on all 11 routes in Urdu/RTL and English/LTR; focus order, visible focus, and 200% text reflow; physical-device checks remain manual.         |
| TEST-RTL-01                           | Section 4.7                         | Direction, navigation order, shaping, numerals, mixed-language layout and overflow.                                                               |
| TEST-INV-01 through TEST-INV-10       | INV-01 through INV-10               | Invariant-specific unit/property/browser suites; see the exact ID catalogue below and `docs/TRACEABILITY.md`.                                     |
| INV-06 privacy                        | NFR-06, SEC-02                      | `TEST-SEC-02-LOCAL-UNTIL-START`, `TEST-SEC-02-LOGS`, `TEST-CHAT-PRIVACY`; service-worker cache bypass assertions.                                 |
| INV-07 secret boundary                | SEC-01                              | `TEST-SEC-01-BOUNDARY`, production client-credential-name scan, and gitleaks CI.                                                                  |
| INV-08 accessible/voice-first actions | NFR-03                              | `TEST-A11Y-01`, `TEST-NFR-03`, `TEST-NFR-03-LOCAL-USABILITY`; physical screen-reader execution remains pending.                                   |
| INV-09 no emoji/placeholder icons     | Section 10.5                        | `TEST-INV-09-EMOJI`; pictogram consistency also requires manual visual review.                                                                    |
| TEST-PWA-INITIAL-SSR                  | SEC-01, PWA                         | Production response headers, nonce CSP, initial HTML, service-worker registration and offline shell in `tests/e2e/pwa-production.spec.ts`.        |
| TEST-NETWORK-01                       | SEC-02                              | Extraction uses same-origin requests; the multi-step same-origin test is `TEST-SEC-02-NETWORK-JOURNEY` in `tests/e2e/phase4-verify-chat.spec.ts`. |
| TEST-SEED-01                          | Seed policy                         | Synthetic seed validation, duplicate/reference checks, and pending-data build policy.                                                             |

### Exact named test ID catalogue

| Requirement                | Test IDs                                                                                                                                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| FR-01 / SCP-01             | `TEST-FR-01`, `TEST-FR-01-CAPTURE`, `TEST-FR-01-PRIVACY`, `TEST-PH1-NAV-01`, `TEST-FYP-W01-CONFORMANCE`, `TEST-FYP-W01-NAV`                                                                      |
| FR-02 / INT-01             | `TEST-FR-02`, `TEST-FR-02-API`, `TEST-FR-02-PIPELINE`                                                                                                                                            |
| FR-03 / OBJ-05             | `TEST-FR-03`, `TEST-FR-03-PROPERTY`                                                                                                                                                              |
| FR-04 / INV-02             | `TEST-FR-04`, `TEST-FR-04-VOICE`, `TEST-INV-02-LOW-CONFIDENCE`                                                                                                                                   |
| FR-05 / INV-10             | `TEST-FR-05`, `TEST-FR-05-SAFETY`, `TEST-INV-10`, `TEST-INV-10-SAFETY-DATA`                                                                                                                      |
| FR-06 / INV-03             | `TEST-FR-06`, `TEST-FR-06-SAFETY-STATUS`, `TEST-INV-03-WARNING-GATES`                                                                                                                            |
| FR-07 / INV-01             | `TEST-FR-07`, `TEST-FR-07-ALARM-FLOW`, `TEST-INV-01-ALARM-GATE`, `TEST-INV-01-PROPERTY`, `TEST-PROFILE-ANCHOR-APPROVAL`                                                                          |
| FR-08 / NFR-04             | `TEST-FR-08`, `TEST-FR-08-ALARM-CHECK`, `TEST-FR-08-ALARM-RING`, `TEST-FR-08-PROD-HIDDEN`, `TEST-FR-08-PROD-RESUME`, `TEST-FR-08-PROD-SCHEDULER`, `TEST-ALARM-FAKE-CLOCK`, `TEST-ALARM-NO-WRITE` |
| FR-09 / INT-03             | `TEST-FR-09`, `TEST-FR-09-VERIFY`, `TEST-VERIFY-EXPIRY`                                                                                                                                          |
| FR-10 / INV-04/05          | `TEST-FR-10`, `TEST-FR-10-GROUNDING`, `TEST-INV-04`, `TEST-INV-05`, `TEST-CHAT-PRIVACY`                                                                                                          |
| FR-11/12 / DIR-01          | `TEST-FR-12`, `TEST-FR-12-MANAGEMENT`, `TEST-FR-12-VOICE-CHECK`, `TEST-PRESCRIPTION-DELETE-CASCADE`, `TEST-PROFILE-DELETE-ALL`, `TEST-PROFILE-SETTINGS`, `TEST-PH1-STORE-01`, `TEST-DATA-01`     |
| F12 / speech               | `TEST-F12-STATE-MACHINE`, `TEST-PH1-SPEECH-01`                                                                                                                                                   |
| FYP-W02                    | `TEST-FYP-W02-CONFORMANCE`                                                                                                                                                                       |
| FYP-W03                    | `TEST-FYP-W03-CONFORMANCE`                                                                                                                                                                       |
| FYP-W04                    | `TEST-FYP-W04-CONFORMANCE`                                                                                                                                                                       |
| FYP-W05                    | `TEST-FYP-W05-CONFORMANCE`, `TEST-FYP-W05-PARSER`                                                                                                                                                |
| FYP-W06                    | `TEST-FYP-W06-CONFORMANCE`                                                                                                                                                                       |
| FYP-W07                    | `TEST-FYP-W07-CONFORMANCE`                                                                                                                                                                       |
| FYP-W08                    | `TEST-FYP-W08-CONFORMANCE`                                                                                                                                                                       |
| FYP-W03/W04/W06            | `TEST-FYP-W03-W04-W06-CONFORMANCE`                                                                                                                                                               |
| PWA / SEC-02               | `TEST-PH1-PWA-01`, `TEST-PWA-01`, `TEST-PWA-INITIAL-SSR`, `TEST-PWA-PRODUCTION-OFFLINE`, `TEST-SEC-02-LOCAL-UNTIL-START`, `TEST-SEC-02-NO-LOG-OR-FILE`, `TEST-SEC-02-LOGS`, `TEST-NETWORK-01`    |
| SEC-01                     | `TEST-SEC-01-BOUNDARY`                                                                                                                                                                           |
| SEC-03/04/05/06            | `TEST-SEC-01` to `TEST-SEC-06` (guide-defined aggregate; research controls remain manual and outside the development track)                                                                      |
| NFR-02                     | `TEST-NFR-02`, `TEST-NFR-02-FIRST-EVENT`, `TEST-NFR-02-SLOW-PROVIDER`                                                                                                                            |
| NFR-03 / TEST-A11Y-01      | `TEST-NFR-03`, `TEST-A11Y-01`, `TEST-PH1-UI-01`, `TEST-PH1-I18N-01`                                                                                                                              |
| NFR-05 / TEST-RTL-01       | `TEST-NFR-05`, `TEST-RTL-01`, `TEST-I18N-DIR-ROUNDTRIP`, `TEST-NAV-GEOMETRY`, `TEST-NAV-CLS`                                                                                                     |
| Research only              | `TEST-RQ-01`                                                                                                                                                                                     |
| Local usability (Phase 5)  | `TEST-NFR-03-LOCAL-USABILITY`                                                                                                                                                                    |
| Network boundary (Phase 5) | `TEST-SEC-02-NETWORK-JOURNEY`                                                                                                                                                                    |
| Rate limiting              | `TEST-RATE-LIMIT-01`                                                                                                                                                                             |

Requirement IDs with no automated test are identified in `docs/TRACEABILITY.md` and the known limitations below; research-track tests are not claimed as executed.

## Executed automated results

| Command                           | Result                                                                                                                                                                                                                                                |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                    | Latest focused rerun pending final validation.                                                                                                                                                                                                        |
| `npm run typecheck`               | Latest focused rerun pending final validation.                                                                                                                                                                                                        |
| `npm test`                        | Latest focused rerun pending final validation.                                                                                                                                                                                                        |
| `npm run verify`                  | Pending final validation.                                                                                                                                                                                                                             |
| `npm run test:e2e`                | Latest complete local run: 171 passed, 23 failed, 34 skipped. Chromium desktop 48 passed/4 failed/5 skipped; Chromium mobile 48 passed/1 failed/8 skipped; WebKit desktop 37 passed/9 failed/11 skipped; WebKit mobile 38 passed/9 failed/10 skipped. |
| `npm run test:e2e:production-pwa` | Latest production harness: 10 passed and 10 failed; Chromium alarm and PWA paths are mixed, and WebKit alarm/PWA cases need physical browser follow-up.                                                                                               |
| `npm run audit`                   | Passed: 0 vulnerabilities.                                                                                                                                                                                                                            |
| `npm run check:first-route-size`  | Passed: 133,302 bytes gzip (130.2 KiB), below the 170 KiB gate.                                                                                                                                                                                       |

All test records below are from local working-tree runs based on base revision `3c941a0`. The Phase 5 changes are uncommitted and therefore have no commit hash; record the final commit hash and CI run links before release evidence is approved.

### Defect log

| Defect ID  | Severity | Requirement             | Reproduction / issue                                                                                           | Status and regression evidence                                                                                                                          |
| ---------- | -------- | ----------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PH5-DEF-01 | Medium   | FYP-W03, INV-02         | Review fields were editable before an explicit Edit action.                                                    | Fixed; read-only initial state and explicit Edit/Finish checks in `TEST-FR-04/06/07/08/12` and W03 conformance test.                                    |
| PH5-DEF-02 | Medium   | FYP-W04, INV-03, INV-10 | Safety review was embedded in Review rather than a separate screen.                                            | Fixed; dedicated `/safety` route, three check items, rerun/back actions and retained gates tested by safety suites and W04 conformance.                 |
| PH5-DEF-03 | Low      | FYP-W06                 | Alarm diagnostics preceded the primary alarm-list task.                                                        | Fixed; list/add/notification ordering recorded in W06 conformance and refreshed screenshots.                                                            |
| PH5-DEF-04 | Low      | NFR-03                  | The opt-in study checkbox could accept an action before its client state was hydrated.                         | Fixed by disabling it until local state is ready; `TEST-NFR-03-LOCAL-USABILITY` covers opt-in, export, and opt-out.                                     |
| PH5-DEF-05 | High     | SEC-01, NFR-05          | Production responses did not emit CSP because the proxy file was not recognized as an active middleware entry. | Fixed with an active nonce middleware entry; production curl now returns nonce CSP plus HSTS, permissions, referrer, no-sniff and frame denial headers. |

## Browser and device matrix

Manual results are to be executed by the team.

| Browser/device               | Locale/direction         | Version | Result                     | Tester/date |
| ---------------------------- | ------------------------ | ------- | -------------------------- | ----------- |
| Chromium desktop             | Urdu RTL and English LTR |         | To be executed by the team |             |
| Chromium mobile emulation    | Urdu RTL and English LTR |         | To be executed by the team |             |
| WebKit desktop               | Urdu RTL and English LTR |         | To be executed by the team |             |
| WebKit mobile emulation      | Urdu RTL and English LTR |         | To be executed by the team |             |
| Android Chrome installed PWA | Urdu RTL and English LTR |         | To be executed by the team |             |
| iOS Safari / standalone      | Urdu RTL and English LTR |         | To be executed by the team |             |

## Defect log

Do not mark a defect closed without a regression test. Add ID, severity, requirement, reproduction, expected/actual, evidence, environment, status, owner, fix revision, and retest result.

## Known limitations

- Background alarms require an executing browser context; fully closed-app exact-time delivery is not guaranteed (EXC-02).
- Urdu speech recognition and synthesis availability varies by device and installed voices.
- Medicine-reference and interaction seeds are empty and pending clinical review; safety remains explicitly not checked/demonstration-safe.
- Deployed Vercel Lighthouse and physical-device results must be recorded by the team.
- Research-track objectives and dataset controls are outside the implemented development track.
