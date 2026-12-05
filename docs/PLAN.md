# Phase Plan

This plan follows Section 13 of `docs/AGENT_GUIDE.md` and the design document's milestones. Phase 0 is approved and Phase 1 Foundations is in progress. Phase 2 remains paused until the owner approves Phase 1. No medical content or external model integration is permitted by this plan.

## Phase 1 - Foundations

**Deliverables:** design tokens, self-hosted fonts, Urdu-first RTL and English i18n, accessible component library and pictogram set, PWA shell/manifest/service worker/install flow, IndexedDB schema and migrations, shared speech service, and navigation.

**Test strategy:** unit-test language formatting, RTL direction, storage migrations and repository behavior; property-test serialization and migration invariants; component-test accessible names, keyboard use and logical layout; run axe checks and Playwright on Chromium/WebKit desktop and mobile. Verify installation and speech capabilities on Android Chrome and iOS Safari devices. Do not invent missing Profile content or icon artwork; seek owner review for wireframe gaps.

**Exit:** PWA installation is evidenced on target devices, storage and speech are tested, and design review is approved.

## Phase 2 - Extraction pipeline

**Deliverables:** capture flow (F2), `/api/extract` contract and progress events, only the approved provider interfaces/mock/custom-provider stub, three-run comparison and voting (F4), deterministic safety-engine boundary (F5), and progress UI. The custom provider remains a stub until the separately developed model and owner approval are available.

**Test strategy:** unit and property tests for three-run alignment, disagreement flags, confidence, validation and provider failure; contract tests for request/result/progress shapes; scenario fixtures for offline, invalid image and insufficient valid responses; verify NFR-02 timing with an instrumented harness. Use synthetic structural fixtures only, not invented medical content. Clinical safety data tests are blocked until a doctor/pharmacist supplies reviewed inputs.

**Exit:** voting and safety-boundary tests pass, scenarios cover the pipeline, and measured NFR-02 results are recorded.

## Phase 3 - Review, confirmation and alarms

**Deliverables:** review/edit/confirm (F6), schedule and alarm creation (F7), alarm list/ring (F8), notifications, voice fallbacks and dose logging.

**Test strategy:** unit and property tests for explicit-confirmation gating, schedule state transitions, alarm identity, dose-log states, snooze and repeat behavior; fake-clock integration tests; component tests for warning acknowledgement and unresolved low-confidence blocks; E2E tests for confirm, reject and alarm actions on Chromium/WebKit desktop/mobile; record real-device alarm limitations without claiming closed-app reliability.

**Exit:** INV-01 to INV-03 suites pass, and real-device checks and browser limits are recorded.

## Phase 4 - Verification, chat and management

**Deliverables:** medicine-box verification (F9), grounded chat and emergency banner (F10), saved-prescription/alarm management (F11), and shared voice input/output (F12). Function 11 is owner-confirmed to cover both saved prescriptions and saved alarms; FR-12 retains its dose-log requirement and traces to both management screens.

**Test strategy:** unit/contract tests for local data boundaries, match/expiry response handling, grounded-answer fallbacks and speech feature detection; component/E2E tests for typed fallback, banner behavior and data management; enforce INV-04 and INV-05. Red-flag tests require an owner-approved corpus; do not create or infer phrases. Provider tests use mocks only.

**Exit:** INV-04/INV-05 suites pass and owner-approved red-flag corpus tests pass. The Function 11 scope is already resolved by the owner; implementation remains subject to the clinical-data boundary.

## Phase 5 - Hardening

**Deliverables:** accessibility, performance, security headers, input limits, rate limiting, error/offline/empty states, reviewed copy, and complete setup/runbook documentation.

**Test strategy:** full lint, emoji, format, type, unit/component/integration/E2E, audit and secret-scan checks; axe and manual keyboard/screen-reader review; cross-browser/mobile matrix; performance measurements for NFR-02 and bundle/memory behavior; privacy tests for local storage, image metadata stripping and API logging. Review every externally transmitted field and verify no health data enters logs or service-worker caches.

**Exit:** Section 11.5 quality gates pass, with usability sessions explicitly recorded as outstanding if not yet performed.

## Phase 6 - Release

**Deliverables:** completed software-testing document with executed results and defect log, completed traceability, usability protocol/report, demo script, reviewed deployment, milestone release and owner/QA sign-off.

**Test strategy:** rerun the complete CI suite and target-device matrix against the release candidate; verify all invariants and requirement-result links; review outstanding clinical-data status and limitations; conduct release checklist and evidence review. Do not enable a custom model adapter unless the owner/model lead authorizes that separate integration step.

**Exit:** Section 14 release checklist is signed by the QA role and owner; MS-07/MS-08 evidence and release tag are complete.
