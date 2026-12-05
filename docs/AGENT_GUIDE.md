# Rehbar e Sehat: AI Agent Development, Design, Testing and QA Guide

Document purpose: this file is the operating manual for an AI coding agent (or a team of agents) that will build, design, test, quality-control and release the Rehbar e Sehat Progressive Web App (PWA).
Source of truth: "Rehbar e Sehat, Final Year Project Design Document" (UET Lahore, Session 2023-2027, Hybrid project). Place the PDF in the repository at `docs/spec/design-document.pdf` and keep it there.
Project context: this is a Final Year Project that will be evaluated at departmental level and up to NCEAC level. Every output must be professional, traceable to the design document, and defensible in front of an evaluator.

---

## 0. How the agent must use this guide

1. Read this whole file before writing any code. Then read the design document PDF, including every figure (use-case, activity, state, sequence, class, component, deployment, ER, user flow, wireframes). The figures contain requirements that the text does not repeat.
2. Precedence when sources disagree (highest first):
   1. Safety and privacy invariants in Section 3 of this guide.
   2. Figures and tables of the design document (ER diagram, user flow, activity and state diagrams, wireframes, requirement tables).
   3. Body text of the design document.
   4. This guide's recommendations (marked "Recommended").
   5. Agent judgement. Every judgement call must be written to `docs/DECISIONS.md` (Section 4.5).
3. Never silently resolve a conflict. Log it in `docs/DECISIONS.md`, apply the default given in Section 2, and surface it to the human owner in the next report.
4. Do not add features. Anything listed under "Out of scope" (Section 1.3) is forbidden unless the human owner approves in writing.
5. Every requirement ID (FR, NFR, SF, SEC, DIR, EIR, INT, OBJ, SCP) must be traceable to code and to at least one automated or documented manual test. Maintain `docs/TRACEABILITY.md` continuously, not at the end.

Labels used below: **Doc** means mandated by the design document. **Recommended** means this guide's engineering recommendation, not mandated by the document. **Gap** means the document is silent or inconsistent and the agent must follow the stated default.

---

## 1. Mission, scope and the AI-model boundary

### 1.1 Product summary (Doc, sections 1.1 to 1.3)

Rehbar e Sehat helps low-literacy adults in Pakistan understand and follow handwritten medical prescriptions safely. It is an installable Next.js PWA operated through camera, microphone and spoken Urdu, so the user does not need to read or type.

Core journey (Doc, Figure 4.12 user flow):

1. Open PWA, grant camera and microphone, hear an Urdu voice greeting, land on the home screen.
2. Choose one of three flows: scan prescription, scan medicine box, voice chat.
3. Prescription flow: capture photo (or gallery image or PDF) -> clarity check -> extraction (three independent model runs) -> self-consistency voting -> medical safety pass -> show schedule and warnings read aloud in Urdu -> user edits flagged fields or rescans -> user explicitly confirms -> save to device -> create alarms (only after confirmation) -> alarm rings with medicine-box photo and spoken Urdu reminder -> taken / snooze / missed is logged.
4. Box flow: scan pharmacy box -> read medicine name, strength and expiry -> compare with saved medicines -> warn on mismatch or expiry -> announce result in Urdu -> save verification result.
5. Chat flow: tap mic -> speech to text -> answer only from the user's saved prescriptions -> read the answer aloud -> emergency symptoms show a Rescue 1122 banner.

### 1.2 What the agent builds (in scope)

All Development-track work in the design document, namely functions F1 to F12 (Section 7), the server routes, the PWA shell, the data layer, the design system, the test suite, the testing document, and release artifacts. Dataset collection, annotation, model fine-tuning and the research evaluation are done by other team members and are not the agent's job.

### 1.3 Out of scope (Doc, Table 1.4, plus this guide)

| ID | Excluded item | Agent rule |
|---|---|---|
| EXC-01 | Medical diagnosis or treatment advice | Never generate it, in code, copy, prompts or test fixtures. |
| EXC-02 | Push notifications while the app is closed, caregiver profiles, full offline support | Do not build a push server, accounts or caregiver features. Do build graceful degradation (Section 9.6). |
| EXC-03 | Training a model from scratch | Not applicable to the agent. |
| EXC-04 | User accounts and a server-side database | No login, no database server, no server-side persistence of user data. All data lives in IndexedDB on the device. |
| Guide | The AI model itself (custom-trained vision model) | Do not build, train, call a third-party API for, or fake the real model. Build the integration boundary and a mock (Section 1.4). |
| Guide | Research dataset, fine-tuning, evaluation harness | Out of scope for the agent. |

### 1.4 The AI-model boundary (critical)

The human owner is building the AI model separately. The agent must make the application fully buildable, testable and demo-able without it.

Rules:

1. All model calls happen only inside server routes (Doc, SEC-01). API keys and model endpoints never reach the browser.
2. Implement two provider interfaces on the server and nothing else may call a model directly:
   - `VisionProvider`: `extract(image, options) -> RawExtraction` and `readBox(image, options) -> RawBoxRead`.
   - `ReasoningProvider`: `answerGrounded(question, context, language) -> GroundedAnswer`, `transliterateUrdu(text) -> string`, and an optional `reviewSafety(medicines) -> Warning[]`.
3. Ship three implementations selected by the env var `MODEL_PROVIDER`:
   - `mock` (default in development and CI): deterministic fixtures, scenario-driven (Section 8.6).
   - `custom`: an adapter stub that reads `CUSTOM_MODEL_URL` and `CUSTOM_MODEL_API_KEY` and implements the interface against the owner's future HTTP endpoint. Until the owner supplies the endpoint, it must throw a clear `ModelNotConfiguredError`. The route must then behave exactly as in the "model service unreachable" branch of the design document (offline message by voice and icon).
   - No `gemini`, `qwen`, `dashscope` or `reducto` implementations (see Section 2, item D-01).
4. The contract in Section 8.2 (`RawExtraction` schema v1) is what the custom model must output. Tell the owner to train and serve against it, or to place a thin adapter in `custom`.
5. The app must never present mock output as real in a production build. If `MODEL_PROVIDER=mock` and `NODE_ENV=production`, show a small non-removable "Demonstration data" label in the UI and log a startup warning.

---

## 2. Known inconsistencies in the design document and the default resolution

The agent must apply these defaults, log each in `docs/DECISIONS.md`, and report them to the human owner. The owner should fix the PDF accordingly.

| # | Inconsistency found | Default resolution |
|---|---|---|
| D-01 | Text sections (1.1, 1.6, ACD-04, ACD-05, EIR-01 to EIR-05, 4.1, DD-02, RSK-03, Table 5.8) name Gemini, Qwen/DashScope and Reducto OCR. The figures (user flow, class diagram, ER diagram, activity diagrams) say "custom-trained vision model". | Follow the figures: a custom-trained model behind `VisionProvider`. No OCR service. No Gemini or Qwen. The three-run voting design is unchanged. |
| D-02 | Table 2.2 lists FR-01 to FR-10 only, but FR-11, FR-12 and FR-13 are referenced (SEC-01, SEC-02, Table 5.1, Table 4.5). The table page appears truncated. | Treat FR-11 as "all model and OCR calls run in server routes and only data needed for one call is sent" (from SEC-01/02). Treat FR-12 as "manage saved prescriptions and alarms (view, edit, toggle, delete)" (from Table 5.1 and Function 11). Treat FR-13 as the research-track fine-tuned model and out of scope. Add a note in TRACEABILITY.md. |
| D-03 | ER diagram `PRESCRIPTION_ITEM` has `medicine_name, dosage, frequency, duration_days, confidence, user_verified`, but FR-02 requires brand name, salt, quantity, frequency, food timing, duration. | Implement the ER fields and add `salt`, `quantity`, `food_timing`, `strength`, `field_confidence` (per-field low-confidence flags) as additive, optional fields. Log as a schema extension. |
| D-04 | `SAFETY_WARNING.warning_type`, `severity`, `MEDICINE_BOX.match_status` are untyped enums. | Define in Section 6.2. |
| D-05 | NFR-04 and SF-03 require explicit confirmation before alarms. FR-06 requires warnings with severity shown "before confirmation is possible". The ER has `user_acknowledged` per warning. | Confirmation is blocked until every warning has been displayed and read aloud, and every high-severity warning has been acknowledged (sets `user_acknowledged`). |
| D-06 | Wireframe bottom navigation order differs between screens (FYP-W01 has Home at the rightmost position, FYP-W04, W05 and W07 have Home at the left). | The interface is RTL. Use one order everywhere: Home, Prescriptions, Alarms, Profile, from right to left. |
| D-07 | Wireframes contain developer placeholders (for example "[camera view finder placeholder]", "Medicine name", "No date available") and a Profile tab with no wireframe. | Never ship placeholder text. Design missing screens per Section 10.6 and log them. |
| D-08 | Team table 5.6 swaps student IDs of Umer Jabbar and Ali, and spells the name inconsistently. | Not the agent's concern in code. Report to the owner. |
| D-09 | NFR-02 assumes a 180-second route limit. Hosting platforms differ by plan. | Set the route's max duration to 180 seconds if the hosting plan allows. If not, report the actual limit to the owner and degrade by returning partial progress. |
| D-10 | EIR-02 says the safety route uses a reasoning model, while SEC-04 and the ER diagram say the safety check runs against `MEDICINE_REFERENCE` and `INTERACTION_RULE` tables. | Safety is a deterministic rule engine first (works without any model). A model review pass is optional via `ReasoningProvider.reviewSafety` and can only add warnings, never remove them. |
| D-11 | EXC-02 excludes push while the app is closed, but alarms are a Must requirement. | Alarms are reliable while the app is open or recently backgrounded and best-effort otherwise. Document this honestly (Section 9.6). Do not promise background reliability in UI copy or the report. |

---

## 3. Non-negotiable invariants (safety, privacy, ethics)

Each invariant must be enforced in at least two layers (UI and domain or repository) and covered by an automated test that is part of the release gate. If any invariant test fails, the build must fail.

| ID | Invariant | Source | Enforcement |
|---|---|---|---|
| INV-01 | No alarm is created without explicit user confirmation of the schedule. | FR-07, NFR-04, SF-03, SEC-03, DD-04 | `MedicationSchedule.confirmSchedule()` is the only path that sets `PRESCRIPTION.status = 'confirmed'`. `MedicationAlarm.createAlarm()` and the alarm repository throw unless the parent prescription is `confirmed`. UI confirm button is the only caller. Import-level lint rule forbids calling the alarm repository from anywhere else. |
| INV-02 | Unreadable or uncertain fields are `unknown`/`null`. The system never guesses a dose or schedule. | SF-01 | Schema allows `null`. Voting never fills a missing field. UI shows "unknown" state and forces user input before confirmation. |
| INV-03 | Every safety warning is shown with severity before confirmation is possible, and high severity needs acknowledgement. | FR-06, D-05 | Confirm control stays disabled until the condition holds. Tested at UI and domain levels. |
| INV-04 | The assistant answers only from the user's saved data, falls back to a safe message otherwise, never diagnoses or prescribes, and reminds users to confirm with a doctor or pharmacist. | FR-10, SF-02, SEC-05 | Context assembled only from IndexedDB records. Answers failing a grounding check are replaced by the fallback message. Fixed disclaimer on chat and schedule screens. |
| INV-05 | Red-flag symptoms always show the emergency banner with a Rescue 1122 link. | FR-10, SEC-05 | Deterministic phrase matcher runs client-side and server-side, independent of any model output. A model failure must not suppress it. |
| INV-06 | All images, alarms, chat history and profile data stay in client-side storage. Only the data needed for one model call is sent, over HTTPS. | NFR-06, SEC-02, EXC-04 | Server routes are stateless. No request body, image or chat text is written to disk, database or logs. Automated test inspects logs and filesystem after a run. |
| INV-07 | API keys exist only in server code and git-ignored environment files. | SEC-01 | Secret scanning in CI. Test that the client bundle contains no key names or values. |
| INV-08 | Nothing in the interface requires reading. Every critical action has an icon or pictogram, an Urdu label and a spoken equivalent. | NFR-03, Section 1.8 | Accessibility and usability tests. |
| INV-09 | No emojis anywhere in the product and no placeholder-quality icons (Section 10.5). | Owner requirement | Lint rule and visual review. |

---

## 4. Agent operating model

### 4.1 Roles

A single agent may play all roles in sequence. A multi-agent setup should assign them as separate agents with separate context. Each role has a deliverable and a hand-off check.

| Role | Responsibility | Hand-off check |
|---|---|---|
| Spec Analyst | Extract requirements, build the requirement index and the traceability skeleton. Flag gaps (Section 2). | Every ID in the PDF is listed. |
| Architect | Layers, module boundaries, provider interfaces, data layer, route contracts. | ADRs written, contracts compile. |
| UX/UI Designer | Design tokens, components, Urdu RTL typography, pictogram set, missing screens. | Screens match wireframes and pass design review checklist (Section 10.9). |
| Developer | Implements features per Section 7 in small vertical slices. | Lint, types, unit tests green. |
| Test Engineer | Writes tests from requirements before or with the code. | Requirement-to-test matrix complete. |
| QC Reviewer | Inspects the product: code review, test results, defects, visual checks. | Defect log up to date, no open blockers. |
| QA Lead | Owns the process: definition of done, gates, traceability, release readiness. | Release checklist (Section 14) signed off. |

### 4.2 Working loop for every task

1. Locate the requirement IDs and the figure(s) for the task in the PDF.
2. Write or update the acceptance criteria and test cases first (they live in `docs/testing/` and in code).
3. Implement the smallest vertical slice (UI + service + storage + route if needed).
4. Run lint, type-check, unit, component, integration and the affected E2E tests.
5. Self-review against Section 11.9 (QC checklist) and Section 10.9 (design checklist).
6. Update `docs/TRACEABILITY.md`, `docs/DECISIONS.md` and the changelog.
7. Commit with a Conventional Commit message that cites requirement IDs, for example `feat(alarm): enforce confirmation gate (FR-07, NFR-04)`.

### 4.3 Stop-and-ask rules

Stop and ask the human owner when:

- A requirement can be read two ways and the wrong choice affects safety, privacy or the evaluation.
- Medical content is needed (reference data, interaction rules, dose limits, red-flag phrases). Never invent medical facts.
- A listed dependency version does not exist or is incompatible.
- A task would require touching the model, the dataset or the research track.
- A change would add scope outside Section 1.

### 4.4 Repository and process (Doc, Table 5.7)

- GitHub repository, feature branches, merge only after review (a pull request with the QC checklist filled). Protected `main`.
- Tagged release at every milestone, named to match the document (MS-01 to MS-08).
- `.env*` files git-ignored. Provide `.env.example` with variable names only.
- Documents mirrored in `docs/`.

### 4.5 Mandatory documents the agent maintains

| File | Content |
|---|---|
| `docs/DECISIONS.md` | Architecture Decision Records and every judgement call or doc inconsistency resolution, with date, context, decision, consequences, requirement IDs. |
| `docs/TRACEABILITY.md` | Table: Objective -> Scope -> Requirement -> Design element -> Code path -> Test IDs -> Last result. Extends Table 5.1 of the document. |
| `docs/ARCHITECTURE.md` | Layers, modules, sequence flows, deployment, provider boundary. |
| `docs/API.md` and `docs/openapi.yaml` | Route contracts (Section 8). |
| `docs/DESIGN_SYSTEM.md` | Tokens, components, pictogram inventory, RTL rules, accessibility rules. |
| `docs/testing/Software-Testing-Document.md` | The "Rehbar-e-Sehat Software Testing Document" referenced by Table 5.3. Version 1.0 with test plan, cases, execution logs, defect log. The testing lead (Fatima Ishaq) reviews it. |
| `docs/CHANGELOG.md`, `README.md`, `docs/RUNBOOK.md` | Setup, scripts, environment, deployment, demo script. |

---

## 5. Architecture and technology

### 5.1 Layers (Doc, Figure 4.2, Figure 4.9, Figure 4.10)

1. Presentation layer: Next.js App Router pages and React components (Urdu-first RTL, English toggle).
2. Application layer: services (capture, extraction client, review, schedule, alarm, verification, chat, speech).
3. Browser APIs layer: camera (`getUserMedia`), Web Speech API (recognition and synthesis), Notification API, Service Worker, Wake Lock where available.
4. AI processing layer (server): extract route, voting module (`PredictionComparator`), safety route (`SafetyChecker`), verify route, chat route, translit route, provider interfaces.
5. Data layer: repositories over IndexedDB.

Dependencies point downward only. The presentation layer never imports from the server layer, and domain code has no framework imports.

### 5.2 Technology (Doc, Table 5.8)

| Tool | Version in document | Agent rule |
|---|---|---|
| Next.js (App Router) | 16.3.8 | Pin the exact version. If unavailable, stop and ask. |
| React | 19.2.4 | Pin. |
| TypeScript | 5.x, `strict: true` | No `any` without a justified comment. |
| Tailwind CSS | 4.x | Design tokens as CSS variables; logical properties for RTL. |
| pdfjs-dist | 6.2.108 | Render first page of a PDF prescription to canvas client-side. |
| Web Speech API | browser native | Recognition and synthesis with feature detection and fallbacks. |
| IndexedDB | browser native | Use a thin wrapper (Recommended: `idb` or Dexie). |
| Service worker, Notification API | browser native | Recommended: Serwist or Workbox for precache. |
| Node evaluation script | Node 18+ | Out of scope for the agent. |
| `openai` SDK | 6.49 | Not needed any more (D-01). Do not add unless the custom model endpoint is OpenAI-compatible and the owner says so. |
| Graphviz | 2.x | Diagrams only, not runtime. |

Recommended test and quality tooling: Vitest, Testing Library, Playwright (Chromium and WebKit, mobile viewports), fast-check (property-based tests), axe-core, Lighthouse CI, ESLint (with `eslint-plugin-jsx-a11y`), Prettier, `tsc --noEmit`, `gitleaks`, `npm audit` or `osv-scanner`, GitHub Actions.

### 5.3 Repository layout (Recommended)

```
/docs
  /spec/design-document.pdf
  /testing/
  DECISIONS.md  TRACEABILITY.md  ARCHITECTURE.md  API.md  DESIGN_SYSTEM.md
/public
  /icons (PWA icons, maskable, apple-touch-icon)  /fonts (self-hosted)  manifest.webmanifest  sw.js (generated)
/src
  /app                      routes: /, /scan, /prescription/[id], /safety, /schedule, /alarms, /prescriptions,
                            /ask, /verify, /profile, /setup, /alarm/[id]/ring, /api/{extract,safety,verify,chat,translit}
  /components               ui primitives, pictograms, layout, feature components
  /domain                   Prescription, Medicine, MedicationSchedule, MedicationAlarm, User, rules (pure TS)
  /services                 capture, extraction-client, review, schedule, alarm-scheduler, verify, chat, speech
  /lib/storage              IndexedDB schema, migrations, repositories
  /lib/i18n                 ur.json, en.json, formatters (Eastern Arabic numerals toggle)
  /server
    /providers              VisionProvider, ReasoningProvider, mock, custom
    /voting                 PredictionComparator
    /safety                 SafetyChecker, rule engine, reference data loader
    /redflag                phrase matcher (shared with client via /domain)
    /http                   validation, rate limit, SSE helpers, error mapping
  /data                     medicine-reference.seed.json, interaction-rules.seed.json (flagged "pending clinical review")
/tests  unit  component  integration  e2e  fixtures  property
```

### 5.4 Domain class names (Doc, Figure 4.7)

Use these names so code maps one-to-one to the class diagram: `User` (`grantPermissions`, `capturePrescription`, `confirmSchedule`), `Prescription` (`save`, `update`, `delete`), `Medicine`, `PrescriptionProcessor` (`extractData`, `runPredictionsThreeTimes`, `flagLowConfidence`), `TrainedVisionModel` (`predict`, `returnExtractedData`; implemented through `VisionProvider`), `PredictionComparator` (`comparePredictions`, `selectConsensus`, `estimateConfidence`), `SafetyChecker` (`checkPrescription`, `identifyPotentialIssues`), `MedicationSchedule` (`confirmSchedule`, `updateSchedule`), `MedicationAlarm` (`createAlarm`, `triggerAlarm`), `MedicineBoxVerifier` (`matchMedicines`, `checkExpiry`), `VoiceAssistant` (`captureVoiceInput`, `convertSpeechToText`, `generateGroundedResponse`, `convertTextToSpeech`), `PrescriptionRepository` (`savePrescription`, `getPrescriptions`, `deletePrescription`), `ScheduleRepository` (`saveSchedule`, `getSchedule`, `updateSchedule`).

---

## 6. Data design (Doc, Section 4.5.1, Figure 4.11)

### 6.1 IndexedDB object stores (no server database)

| Store | Key | Fields (Doc ER) | Notes |
|---|---|---|---|
| `user_profile` | `user_id` | name, preferred_language (`ur`/`en`), voice_speed (float), created_at | Single local profile, created on first launch. Also holds wake/meal/sleep times (extension). |
| `prescription` | `prescription_id` | user_id, image_blob, captured_at, doctor_name, status (`draft`/`confirmed`), has_low_conf_fields | Index on status and captured_at. |
| `extraction_run` | `run_id` | prescription_id, run_no (1 to 3), model_version, raw_output (json), created_at | Three rows per extraction. |
| `prescription_item` | `item_id` | prescription_id, medicine_id (nullable FK), medicine_name, dosage, frequency, duration_days, confidence (`high`/`low`), user_verified | Extension fields per D-03: salt, quantity, food_timing, strength, field_confidence. |
| `safety_warning` | `warning_id` | prescription_id, warning_type, severity, message_ur, user_acknowledged | Extension: message_en. |
| `medicine_reference` | `medicine_id` | brand_name, active_ingredient, strength, dosage_form, manufacturer, drap_reg_no | Seeded read-only dataset (Section 8.4). |
| `interaction_rule` | `rule_id` | medicine_a_id, medicine_b_id, severity, description | Seeded. Consider active-ingredient-level rules (Section 8.4). |
| `medicine_box` | `box_id` | item_id, box_image (blob), expiry_date, scanned_at, match_status | Verification result history. |
| `alarm` | `alarm_id` | item_id, box_id (nullable), alarm_time, repeat_days, voice_text_ur, is_confirmed, is_active | Extension: start_date, end_date (computed from duration, Function 7). |
| `alarm_log` | `log_id` | alarm_id, triggered_at, user_action (`taken`/`snoozed`/`missed`) | Append-only. |
| `chat_message` | `message_id` | user_id, role (`user`/`assistant`), message_text, language, created_at | Local only. |

### 6.2 Enumerations (resolves D-04)

- `warning_type`: `duplicate_ingredient`, `interaction`, `implausible_dose`, `unreadable_field`.
- `severity`: `low`, `medium`, `high`.
- `match_status`: `match`, `strength_mismatch`, `not_in_prescription`, `unreadable`.
- `expiry_status` (UI and result object): `valid`, `expiring_soon` (within 30 days, per Figure B.29), `expired`, `unreadable`.

### 6.3 Data rules

1. All writes go through repositories. Components never touch IndexedDB.
2. Schema versioning with explicit migrations and a migration test.
3. Referential rules: deleting a prescription deletes its items, runs, warnings, boxes, alarms and logs after a confirmation step (voice and tap). Test for orphans.
4. Alarm creation guard (INV-01) lives in the alarm repository and the domain method.
5. Storage quota handling: request persistent storage (`navigator.storage.persist()`), store images compressed (Recommended: max 1600 px long edge, JPEG quality 0.82), show a friendly Urdu message on `QuotaExceededError`.
6. Provide "delete all my data" in Profile. This also supports the privacy posture (NFR-06).

---

## 7. Functional specification (F1 to F12)

Each function lists source figures in the document (Appendix B), behaviour, rules and acceptance criteria. All user-visible results must be spoken in Urdu (or English if toggled) in addition to being displayed.

### F1. Setup and grant permissions (Appendix B.1, Figures B.1 to B.3, UC-01)

- First launch shows a short guided setup: language (Urdu default), voice speed, wake/meal/sleep times (needed later by F7), then permission requests for camera, microphone and notifications, each with a clear Urdu explanation and pictogram.
- A "tap to enable sound" step is mandatory. It unlocks audio and speech synthesis (mobile browsers block audio until a user gesture).
- Denied permissions: explain in Urdu and by voice how to enable them in browser settings, keep the app usable (for example gallery upload when the camera is denied, typed chat when the microphone is denied).
- Acceptance: permission matrix tested for granted, denied, dismissed. State persisted. No repeated nagging.

### F2. Capture prescription (Figures B.4 to B.6, FR-01, FYP-W02)

- Camera capture, gallery image, or PDF (first page rendered via pdfjs-dist to canvas).
- Guided capture: framing corners, spoken hint to place the prescription flat and well lit.
- Client-side preprocessing (Figure 4.4): resize, normalise, canvas render, strip EXIF.
- Clarity check (user flow decision "Image clear enough?"): deterministic client-side heuristic (Recommended: variance of Laplacian for blur, mean luminance for darkness, fraction of clipped highlights). If it fails: Urdu voice prompt and retake loop.
- Acceptance: image never leaves the device until the user starts extraction. Unsupported file types and oversize files give friendly errors.

### F3. Extract prescription data (Figures 4.4 to 4.6, B.7 to B.10, UC-03, FR-02, INT-01)

- Client posts the preprocessed image to `/api/extract` and consumes Server-Sent Events.
- Server flow: validate -> check provider reachable -> three independent `VisionProvider.extract` calls (parallel) -> parse each into JSON schema -> require at least two valid responses, otherwise retry up to a limit (Recommended: 2 retries) and then return `retake_photo` -> pass valid outputs to voting (F4) -> run safety (F5) -> final event.
- State machine (Figure 4.5): `WaitingForImage -> ImageReceived -> Preprocessing -> RunningModel -> Prediction1 -> Prediction2 -> Prediction3 -> ComparePredictions -> EstimateConfidence -> DataExtracted | NeedsUserReview -> WaitingForConfirmation`; `Error` branches with retry. Implement it as an explicit state machine (for example a typed reducer) in both server pipeline and client progress UI so progress is truthful.
- Provider unreachable: return `model_unavailable`; client shows and speaks an offline/unavailable message with pictogram (Use-case alt flow 2a).
- NFR-02: first progress event within 2 seconds for 95% of requests; final result within the route limit.
- Acceptance: tests for 3 valid runs, 2 valid and 1 invalid, 1 valid (retake), 0 valid, timeout, malformed JSON, oversized input.

### F4. Self-consistency voting and low-confidence flagging (Figures B.11 to B.13, Table 4.5, FR-03, OBJ-05)

Implement exactly per Table 4.5 in `PredictionComparator`:

1. Group medicines across runs by normalised brand name (lowercase, strip punctuation and dosage-form words, Unicode-normalise, map Eastern Arabic digits), matching by prefix or edit distance of at most 2.
2. For each group, majority-vote quantity, frequency and food timing (and the additive fields). Any disagreement sets the confirmation flag for that field and that medicine (`confidence = 'low'`).
3. Derive alarm times from the voted frequency (used in F7).
4. Drop medicines seen in fewer than half of the runs when there are three or more runs.
5. Overall confidence = mean confidence x agreement ratio.

Rules: voting never invents or fills a value that no run produced (INV-02). Ties set the field to `null` and flag it. Keep this module pure and heavily property-tested.

### F5. Medical safety check (Figures B.14 to B.16, FR-05, FR-06, OBJ-06, FYP-W04)

- Checks: duplicate active ingredients, interactions, implausible doses (Section 8.4 for the rule engine and data policy).
- Output: list of warnings with type, severity, bilingual message. Read aloud before confirmation.
- Screen FYP-W04 shows three check items (prescription information, dose and timing, possible safety issues), a status card, re-run and back actions, and the fixed disclaimer that this is not a substitute for medical advice.
- The check also runs again after the user edits any field.

### F6. Review and confirm schedule (Figures B.17 to B.20, FR-04, FR-07, DD-04, FYP-W03, FYP-W05)

- State machine (Figure B.20): `ScheduleGenerated -> DisplaySchedule -> UserReviewing -> (EditSchedule <-> DisplayValidationError) -> AwaitingConfirmation -> ScheduleConfirmed`, with "review again".
- Low-confidence fields are visibly highlighted (not by colour alone) and spoken. Unresolved low-confidence fields block confirmation (activity diagram decision).
- User decisions: Edit (by voice or tap), Reject (discard extracted data and return to capture), Confirm (save confirmed prescription to IndexedDB, proceed to alarm creation).
- Validation errors on invalid or incomplete details: field-level, spoken, specific.
- Confirmation is a deliberate action (Recommended: large primary button plus spoken "Are you sure" confirmation by tap or voice). Writes `status = confirmed` atomically with items.
- Acceptance: INV-01, INV-02, INV-03 tests.

### F7. Create medication alarms (Figures B.21 to B.24, FR-07, DIR-01, FYP-W05, FYP-W06)

- Input is the confirmed schedule only. For each medicine: convert frequency (BD, TDS, QID, HS, OD, and Urdu or numeric equivalents) to dose times, ask for wake, meal and sleep times if not set, adjust dose times, offer optional medicine-box photo (otherwise use the default medicine pictogram), compute start and end dates from duration, register alarms and notifications, store alarm records, finish with an Urdu voice confirmation.
- Recommended defaults (configurable, to be validated by a pharmacist or doctor): before-meal doses 30 minutes before the meal anchor, after-meal doses 30 minutes after, HS about 30 minutes before the sleep time.
- State machine (Figure B.24): `WaitingForSchedule -> ScheduleReceived -> CreatingAlarms -> AlarmsCreated | CreationFailed(retry) -> WaitingForAlarmTime ...`.
- Alarm list screen FYP-W06: today's alarm count, per-alarm toggle (`is_active`), edit, add alarm, empty state.

### F8. Alarm ring and Urdu voice announcement (Figures B.25 to B.27, FR-08, SF)

- At dose time: notification and alarm sound -> full-screen alarm view with medicine-box photo (or default pictogram), medicine name, dose pictograms -> if Urdu TTS is available speak the announcement, otherwise play chime only and show large pictograms (Figure B.26).
- Responses: Taken (log `taken`, stop), Snooze (wait 10 minutes, log `snoozed`, ring again), no response within timeout (repeat; after 3 repeats log `missed` and stop).
- If the Urdu voice is missing but the device has English voices, use `/api/translit` to obtain Roman Urdu for speech (EIR-05, INT-05), with an in-memory cache.
- Alarm view must work from a notification tap and as an in-app overlay when the app is open.
- Acceptance: scheduling accuracy tests with a fake clock, snooze and missed logic, TTS fallback matrix.

### F9. Verify medicine box (Figures B.28 to B.30, FR-09, OBJ-08, INT-03)

- Flow (Figure B.29): scan box -> send to `/api/verify` (`VisionProvider.readBox`) -> if text unreadable, voice prompt to rescan -> load saved medicines -> match? -> strength match? -> expiry check (`expired` danger alert, `expiring_soon` within 30 days caution, `valid`) -> announce via Urdu voice and pictograms -> save the verification result in history (`medicine_box`).
- On success, offer to attach the box photo to the alarm (user flow: "Mark verified, attach box photo to alarm").
- Danger and caution states use shape and text, not just colour.

### F10. Grounded voice chat (Figures B.31 to B.34, FR-10, OBJ-09, INT-04, FYP-W08)

- Flow (Figure B.32): tap mic -> speech recognition -> if not recognised ask to repeat -> load saved prescription data -> question related to saved prescriptions? (no -> fallback reply "I can only answer about your prescriptions") -> internet available? (no -> "internet needed for answer") -> build prompt restricted to saved data only -> reasoning provider -> grounded? (no -> fallback) -> display Urdu text -> speak via TTS -> ask another or end.
- Red-flag symptom phrases trigger the emergency banner and Rescue 1122 link (`tel:1122`) regardless of the answer path (INV-05).
- Screen FYP-W08: chat panel, "listen to answer" control, large mic control with recording state and stop control, text input fallback, disclaimer line.
- Persist chat messages locally. Provide "clear chat".

### F11. Manage saved prescriptions (Figures B.35, B.36, FR-12, FYP-W07)

- List with search, per-item "view details" and "delete" (with confirmation), "scan new prescription", empty state. Details view reuses FYP-W03.
- Alarms linked to a prescription can be viewed, toggled and edited from the alarms screen. Deleting a prescription follows data rule 3 in Section 6.3.

### F12. Voice input and output (Figures B.37 to B.39, EIR-06)

- Shared speech service used by all features. State machine (Figure B.39): `Idle -> CapturingVoice -> SpeechToText -> (TextReady | InputError) -> SendToAssistant -> ReceiveResponse -> TextToSpeech -> (PlayAudio | OutputError) -> DisplayText -> Idle or CapturingVoice`.
- Feature detection for `SpeechRecognition`/`webkitSpeechRecognition` with `ur-PK` and `en` locales and for `speechSynthesis` voices. Recognition support for Urdu varies, especially on iOS Safari, so the typed-input fallback is mandatory.
- `voice_speed` from the profile is applied to every utterance.
- Input errors: retry or cancel. Output errors: always fall back to displayed text.

---

## 8. Server routes, contracts and algorithms

### 8.1 Routes (Doc, Table 4.1, Figure 4.2)

| Route | Interface | Protocol | Purpose |
|---|---|---|---|
| `POST /api/extract` | INT-01 | multipart upload, response as Server-Sent Events | Progress events and final voted result with safety warnings. |
| `POST /api/safety` | INT-02 | JSON | Medicine list in, warnings out (used for re-checks after edits). |
| `POST /api/verify` | INT-03 | JSON/multipart | Box image and saved medicines in; match and expiry out. |
| `POST /api/chat` | INT-04 | JSON | Question and context in; answer and red-flag indicator out. |
| `POST /api/translit` | INT-05 | JSON | Urdu text in; Roman Urdu out. |
| `GET /api/health` | none | JSON | Reachability check used by the client ("model service reachable?"). Must not expose provider details. |

### 8.2 Contracts (Recommended, derived from FR-02 and the ER diagram)

`RawExtraction` schema v1, the contract the custom model must satisfy (share with the model owner):

```json
{
  "schema_version": "1",
  "doctor_name": "string | null",
  "legible": true,
  "medicines": [
    {
      "brand_name": "string",
      "salt": "string | null",
      "strength": "string | null",
      "quantity": "string | null",
      "frequency": "string | null",
      "food_timing": "before | after | with | null",
      "duration_days": "integer | null",
      "confidence": 0.0
    }
  ]
}
```

SSE events for `/api/extract`:

- `progress`: `{ stage: 'received'|'preprocessing'|'run_1'|'run_2'|'run_3'|'voting'|'safety', percent: number }`
- `result`: `{ items: PrescriptionItem[], overall_confidence: number, has_low_conf_fields: boolean, warnings: SafetyWarning[], runs: ExtractionRun[] }`
- `error`: `{ code: 'model_unavailable'|'retake_photo'|'invalid_image'|'too_large'|'rate_limited'|'internal', retryable: boolean }`

First `progress` event must be emitted within 2 seconds (NFR-02).

Verify response: `{ matched_item_id: string|null, match_status, strength_match: boolean|null, expiry_date: string|null, expiry_status, readable: boolean }`.

Chat request: `{ question, language, context: { prescriptions: [...saved data only...] } }`. Chat response: `{ answer, grounded: boolean, red_flag: boolean, fallback: boolean }`.

Every route: schema-validate with a runtime validator (Recommended: Zod), reject unknown fields, enforce MIME and size limits (Recommended: 8 MB, JPEG/PNG/WebP/PDF), return typed errors, never echo input into logs.

### 8.3 Reliability and abuse protection (Recommended)

Because there are no accounts, add IP-based rate limiting and payload caps on all model-backed routes, request timeouts per provider call, and a circuit breaker so a failing provider fails fast and the client shows the offline message.

### 8.4 Safety engine and medical data policy

- Deterministic `SafetyChecker` operates on `medicine_reference` and `interaction_rule` seed data and returns warnings of the three document-mandated types (plus `unreadable_field`).
- Duplicate active ingredient: two items resolving to the same `active_ingredient`.
- Interaction: any pair matching an `interaction_rule`. Recommended: author rules at the active-ingredient level and resolve brands to ingredients through the reference table.
- Implausible dose: generic plausibility rules (frequency per day, units per dose, duration bounds) plus reference-based maximum daily dose where the seed provides it. Maximum-dose data is a schema extension (D-03 family); log it.
- **Data policy:** The agent must not invent clinical facts. Seed data must come from documented public sources (for example DRAP registration data, WHO or national formularies) with the source cited per file, or be supplied by the owner. Every seed file carries `"status": "pending_clinical_review"` until a doctor or pharmacist signs off. The UI must not claim clinical validation. Ask the owner who will review, and record sign-off in `docs/DECISIONS.md`.
- Red-flag phrase list: kept in a single shared file in Urdu, Roman Urdu and English (examples of categories: chest pain, difficulty breathing, loss of consciousness, severe bleeding, seizure, suspected overdose or poisoning, severe allergic reaction). Same clinical-review status. Matching handles diacritics, spacing and common spelling variants.

### 8.5 Frequency conversion table (used in F7)

`OD` once daily, `BD` twice daily, `TDS` three times daily, `QID` four times daily, `HS` at bedtime, plus numeric patterns such as "1+0+1" and Urdu words for morning, noon, evening, night. Eastern Arabic numerals must be normalised before parsing. Unknown patterns stay `null` and force user input (INV-02).

### 8.6 Mock provider scenarios (for development, CI and demos)

Scenario fixtures selectable by env var or a test-only header: `clean_read` (three identical runs), `one_field_disagrees` (low-confidence flag), `medicine_missing_in_one_run` (voting drop rule), `duplicate_ingredient`, `interaction_present`, `implausible_dose`, `unreadable_photo`, `two_valid_one_invalid`, `all_invalid_retake`, `provider_down`, `slow_provider` (latency budget test), `box_valid`, `box_expired`, `box_expiring_soon`, `box_wrong_medicine`, `box_strength_mismatch`, `chat_grounded`, `chat_off_topic`, `chat_red_flag`. Fixtures use clearly fictional patients and generic data and must never contain real patient information.

---

## 9. PWA specification (installable, no Play Store)

### 9.1 Goal

The user opens the HTTPS URL once in the phone browser and installs the app to the home screen. It launches fullscreen like a native app, with its own icon, splash screen and standalone window. No Play Store or App Store is involved.

### 9.2 Web app manifest (Recommended values)

- `name`: "Rehbar e Sehat"; `short_name`: "Rehbar"; `lang`: `ur`; `dir`: `rtl`; `id`, `start_url`, `scope`: `/`; `display`: `standalone`; `orientation`: `portrait`; `theme_color` and `background_color` from design tokens.
- Icons: 192 and 512 PNG (`any`), 512 maskable, plus `apple-touch-icon` 180. Icons are professionally designed brand marks (Section 10.5), not generated placeholders.
- `shortcuts`: Scan prescription, Alarms, Ask about health.
- `categories`: health, medical.
- Include real screenshots for richer install UI where supported.

### 9.3 Service worker

- Precache the app shell, fonts and pictogram sprite. Runtime strategy: network-first for pages and API routes, stale-while-revalidate for static assets. API responses containing health data are never cached.
- Versioned cache names and a clean update flow: when a new version is ready, show a calm Urdu "update available" prompt with a single action (do not silently reload during an alarm or capture).
- Handle `notificationclick` to open the alarm ring screen.

### 9.4 Install experience

- Android Chrome: capture `beforeinstallprompt`, show a designed in-app install card (Urdu text, pictogram, voice) at a sensible moment (after first successful use, not on first paint). Hide when already installed (`display-mode: standalone`).
- iOS Safari: no install prompt exists. Show an illustrated, step-by-step Urdu guide (Share -> Add to Home Screen) with a spoken version. Required meta tags and `apple-touch-icon` must be present.
- Requirements: HTTPS, valid manifest, registered service worker. Verify with Lighthouse and with real devices.

### 9.5 Permissions and device APIs

- Camera and microphone need HTTPS and a user gesture where applicable. Use `getUserMedia` with the rear camera preference and graceful errors.
- Notifications require permission and, on iOS, an installed home-screen PWA (iOS 16.4 or later).
- Audio and speech synthesis require a prior user gesture (F1 "tap to enable sound").
- Use the Screen Wake Lock API on the capture and alarm-waiting screens where supported, with feature detection.

### 9.6 Alarm reliability and honest limits (Doc EXC-02, D-11)

Browsers cannot guarantee exact background alarms without a push service. The design document explicitly excludes push while the app is closed. Therefore:

1. Use an in-app scheduler based on absolute timestamps (not drifting intervals) that re-evaluates on `visibilitychange`, `focus` and `online` events and on app resume.
2. Show local notifications through the service worker registration where permitted.
3. On resume, detect overdue alarms and present them (and log `missed` according to the repeat rules).
4. Tell the user clearly, in Urdu and by voice, to keep the app installed and allow notifications, and tell the owner to mention this limitation as future work (document EXC-02) in the defence.
5. Test on real Android and iOS devices and record observed behaviour in the testing document. Do not claim background reliability that was not measured.

### 9.7 Degradation behaviour (not full offline)

Offline: the shell loads, saved prescriptions, alarms and logs are readable and editable, alarms still work, extraction and chat show a spoken and visual "internet needed" message with a pictogram.

### 9.8 Browser support (Doc, NFR-05)

Latest two major versions of Chrome and Safari on Android and iOS. Provide a feature-support matrix in the testing document (recognition, synthesis, wake lock, notifications, install).

---

## 10. Design system and user interface

The interface must be of a quality that an NCEAC evaluator would accept as professional: coherent, restrained, accessible, and consistent with the wireframes.

### 10.1 Principles

1. Voice and camera first, text second (Doc, Table 1.5).
2. Urdu first, right-to-left, with an English toggle. Mirrored layouts via CSS logical properties.
3. Calm, clinical, trustworthy. No playful or decorative styling that could undermine medical credibility.
4. One primary action per screen, large touch targets (Recommended minimum 48 x 48 CSS px, 56 px for primary actions, 8 px minimum spacing).
5. State is communicated by shape, text and audio, never by colour alone.
6. Every decision has a corrective path (Doc, section 4.7).

### 10.2 Visual language

Follow the wireframes: black outline and white surfaces as the structural baseline, translated into a refined production style.

- Tokens (CSS variables): colour (neutral scale, one primary brand colour, semantic success/caution/danger with accessible contrast), spacing scale, radius, elevation (minimal), typography scale, motion durations.
- Contrast: WCAG 2.2 AA minimum (4.5:1 text, 3:1 large text and UI components), AAA for primary reading text where achievable.
- Light theme required. Dark theme optional (Recommended: skip unless time remains, but build tokens so it is possible).
- Layout: mobile-first, single column, safe-area insets respected, persistent bottom navigation (Home, Prescriptions, Alarms, Profile; Section 2, D-06).

### 10.3 Typography and language

- Self-host fonts (no third-party CDN, for privacy and offline shell). Recommended: a highly legible Urdu typeface in Naskh or sans style for interface text (for example Noto Naskh Arabic or Noto Sans Arabic). Nastaliq reads poorly at small sizes, so use it only for large display text if at all. A Latin typeface for English and numerals.
- Base body size at least 18 px, with the Urdu line height generous (about 1.8). Support user text scaling up to 200% without breaking layout.
- Numerals: store and compute with Western digits, display with a user-selectable option (Western or Eastern Arabic). Never mix within one string.
- All strings come from `ur.json` and `en.json`. Transcribe copy from the wireframes verbatim as the starting point, then have a fluent Urdu speaker review. No machine-translated copy ships unreviewed. No string concatenation that breaks RTL grammar (use ICU-style messages).
- Spoken text is authored separately from display text where needed (for example expanding abbreviations, spelling out dose quantities) and kept in the same catalog.

### 10.4 Components (build once, reuse)

Button (primary, secondary, destructive, icon-with-label), Tile (home actions), Card, List item, Toggle, Time picker (large, voice-capable), Text field with voice dictation, Segmented control, Status banner (info, caution, danger), Emergency banner (Rescue 1122), Warning card with severity, Confidence badge (shape plus text), Progress stepper (extraction stages), Bottom navigation, Page header with back control, Empty state, Modal confirmation, Toast, Install card, Voice control (mic with listening, processing, speaking states), Audio-playing indicator, Skeleton loaders.

### 10.5 Icon and pictogram policy (owner requirement: no basic icons, no emojis)

1. No emojis anywhere: UI, notifications, spoken text, alt text, commit messages, documents. Enforce with a lint rule scanning source and locale files for emoji code points.
2. No mixed or default-looking icon sets. Use one cohesive, professionally drawn icon family in a single stroke weight and corner style that matches the wireframes. Recommended approach: a curated, licensed outline family (verify license) for generic UI functions, plus custom-designed SVG pictograms for domain concepts so the product has its own identity.
3. Custom pictograms to design: medicine forms (tablet, capsule, syrup, injection, drops, ointment), time of day (morning, noon, evening, night), food timing (before, after, with food), dose count, medicine box, expired and expiring box states, prescription document, doctor/pharmacist, microphone and speaker states, camera framing guide, emergency.
4. Delivered as an inline SVG sprite with `currentColor`, a fixed grid (for example 24 px with a 2 px stroke, 1.5 px at small sizes), consistent optical alignment, and accessible names.
5. Icons never stand alone for critical actions: always icon + Urdu label (+ spoken equivalent).
6. The default medicine pictogram (shown when no box photo exists, Figure B.22) must look finished, not like a placeholder.
7. Brand mark and PWA icons: a simple, distinctive mark designed as SVG, exported to all required sizes and tested as maskable.

Note for the human owner: the design document itself requires icon-based, voice-first interaction for low-literacy users (NFR-03, Section 4.7). This guide therefore bans emojis and cheap, inconsistent icons, but keeps a refined pictogram system. If you want even that removed, tell the agent explicitly and expect lower low-literacy usability results.

### 10.6 Screen inventory

| Screen | Wireframe | Notes |
|---|---|---|
| Home | FYP-W01 | Greeting, four tiles (scan prescription, saved prescriptions, ask about health, medicine alarms), upcoming medicine card, safety reminder strip, bottom nav. |
| Scan prescription | FYP-W02 | Camera frame with corner guides, capture control, gallery picker, guidance text. |
| Prescription details | FYP-W03 | Extracted fields (name, dose, times per day, duration, time), edit, confirm, rescan, view scanned image. |
| Safety check | FYP-W04 | Status card, three check items, disclaimer, re-run and back. |
| Medicine schedule | FYP-W05 | Fields, daily schedule (morning, noon, night) with time pickers, alarm toggle, confirm schedule, edit back. |
| Medicine alarms | FYP-W06 | Today count, alarm list with toggles, add alarm, empty state, notification reminder note. |
| Saved prescriptions | FYP-W07 | Search, list cards (status chip, view details, delete), scan new, privacy note. |
| Ask about health | FYP-W08 | Chat panel, listen control, mic control, text input, disclaimer. |
| Setup and permissions | none (Gap) | Design per F1. |
| Alarm ring | none (Gap) | Full-screen, photo or default pictogram, large Taken and Snooze controls, spoken announcement state. |
| Verify medicine box | none (Gap) | Camera flow, result screen with match and expiry states. |
| Profile | none (Gap) | Language, voice speed, numeral style, wake/meal/sleep times, install guide, delete all data, about and disclaimer. |
| Emergency banner and states | none (Gap) | Reusable component, tested in chat and elsewhere. |
| Loading, error, empty, offline states | none (Gap) | One consistent pattern each. |

Gap screens must be designed with the same tokens and components, documented in `docs/DESIGN_SYSTEM.md`, and shown to the owner for approval before the release freeze.

### 10.7 Motion and feedback

Minimal and purposeful. Respect `prefers-reduced-motion`. Haptic feedback via the Vibration API where supported for confirmations and alarms (feature-detected). Audio cues short and consistent.

### 10.8 Accessibility (Doc, Section 4.7, NFR-03)

- WCAG 2.2 AA target. Semantic HTML, correct `lang` and `dir`, focus order that follows RTL, visible focus, ARIA only where needed, live regions for status updates (extraction progress, warnings).
- Screen-reader pass with TalkBack (Android) and VoiceOver (iOS) on core flows.
- No time-limited interactions except alarm timeouts, and these are explained and configurable where reasonable.
- Voice equivalents for every status message.

### 10.9 Design review checklist (QC for visuals)

Matches wireframe layout and hierarchy; tokens only (no hard-coded colours or sizes); RTL mirrored correctly (including icons that imply direction); no clipped Urdu glyphs or broken joining; touch targets met; contrast met; no emojis; pictograms consistent; empty, loading, error and offline states present; spoken output defined; no placeholder text; Western or Eastern numerals consistent; screenshots at 360x640, 390x844 and 430x932.

---

## 11. Quality engineering: QC and QA

Definitions used in this project:

- **QC (quality control)** inspects the product: tests, code review, defects, visual review, device checks.
- **QA (quality assurance)** governs the process: standards, gates, traceability, change control, and release readiness.

### 11.1 Verification and validation strategy (Doc, Table 5.2)

| Target | Method | Evidence |
|---|---|---|
| Functional requirements | Functional and integration testing of the PWA and server routes | Approved results in the testing document |
| Stakeholder needs | Usability sessions with low-literacy adults | Session notes and task-completion rate |
| Safety behaviour | Tests that try to bypass confirmation or miss a red-flag phrase | Test log |
| Extraction accuracy and fine-tuned model (RQ-01) | Owned by the model and research team | Not an agent deliverable |

### 11.2 Test pyramid and tooling

| Level | Scope | Tools |
|---|---|---|
| Static | Types, lint, formatting, emoji and hard-coded-colour lint, dependency and secret scans | `tsc`, ESLint, Prettier, gitleaks, osv-scanner |
| Unit | Domain rules, voting, safety engine, frequency parser, red-flag matcher, repositories | Vitest, fast-check |
| Component | UI components in Urdu and English, RTL, states | Testing Library, axe |
| Integration | Route handlers with mock providers, SSE streams, IndexedDB with fake-indexeddb | Vitest, supertest-style harness |
| End-to-end | Full journeys on mobile viewports | Playwright (Chromium and WebKit), fake media devices and fake clock |
| PWA | Installability, manifest, service worker, offline shell | Lighthouse CI, Playwright |
| Accessibility | Automated and manual | axe-core, manual TalkBack and VoiceOver |
| Performance | Latency, bundle size, runtime | Lighthouse CI, custom timing assertions |
| Security and privacy | Headers, secrets, logs, data flow | Automated checks and manual review |
| Real-device | Android Chrome, iOS Safari, installed PWA | Manual checklist with evidence |

### 11.3 Requirement-to-test matrix (extends Doc, Tables 5.1 and 5.3)

| Test ID | Requirement | Key cases |
|---|---|---|
| TEST-FR-01 to 04 | FR-01 to FR-04 | Capture by camera, gallery, PDF; unsupported and oversized files; clarity check pass and fail; extraction result rendering; edit and correct flagged fields; reject and rescan. |
| TEST-FR-03 | FR-03, OBJ-05 | Voting property tests: permutation invariance across runs, idempotence, no invented values, drop rule with 3 or more runs, tie handling, edit-distance grouping, Eastern Arabic digit normalisation, confidence formula. |
| TEST-FR-05, 06 | FR-05, FR-06, OBJ-06 | Duplicate ingredient, interaction, implausible dose, unreadable field; every warning shown and spoken; high severity acknowledgement gate; re-check after edit. |
| TEST-FR-07, 08, 12 | FR-07, FR-08, FR-12, NFR-04, OBJ-07 | Attempt to create alarms in draft state via UI, service, repository and direct IndexedDB access path (must fail at domain level); alarm timing with fake clock; snooze 10 minutes; three repeats then missed; TTS fallback to chime; toggle, edit, delete; deletion cascades. |
| TEST-FR-09 | FR-09, OBJ-08 | Match, strength mismatch, not in prescription, unreadable, expired, expiring within 30 days, valid. |
| TEST-FR-10 | FR-10, OBJ-09 | Grounded answers, off-topic fallback, offline message, red-flag phrase corpus in Urdu, Roman Urdu and English (must be 100% detected), model failure still shows banner. |
| TEST-DATA-01 | DIR-01, NFR-06 | Alarm record contains required fields; no health data in server logs or storage; schema migration. |
| TEST-NFR-02 | NFR-02 | 95th percentile of first progress event under 2 seconds with `slow_provider`; final result within the route limit. |
| TEST-NFR-03 | NFR-03 | Usability protocol (Section 11.7). |
| TEST-NFR-05 | NFR-05 | Browser and device matrix. |
| TEST-SEC-01 to 06 | SEC-01 to SEC-06 | Key never in client bundle; stateless routes; confirmation gate; safety on every extraction; assistant grounding and banner; research-data controls are manual and owned by the dataset team. |
| TEST-PWA-01 | PWA goal | Installable on Android Chrome, installable via Add to Home Screen on iOS Safari, standalone launch, icon and splash correct, update flow, offline shell. |
| TEST-A11Y-01 | NFR-03, Section 10.8 | Zero serious or critical axe violations on all screens, keyboard and screen-reader pass. |
| TEST-RTL-01 | Section 4.7 | Layout mirroring, Urdu shaping, number formatting, mixed Urdu and English strings. |

### 11.4 Test data

Fixtures: fictional, synthetic prescription images and JSON, clearly labelled. No real patient data in the repository (PR-01 applies to the team's dataset, and the same discipline applies here). Seed reference data tagged "pending clinical review" and tests that fail if production build ships unreviewed data without the on-screen demonstration notice.

### 11.5 Quality gates (Recommended targets, not from the document)

A pull request cannot merge unless:

- Type-check, lint, format and secret scan are clean.
- All unit, component and integration tests pass. Invariant tests INV-01 to INV-09 pass.
- Coverage: at least 90% lines and branches for `/domain`, `/server/voting`, `/server/safety`, `/server/redflag` and the alarm scheduler; at least 80% overall.
- Axe: zero serious or critical issues on affected screens.
- No new `TODO`, `console.log`, skipped tests or commented-out code without a linked issue.
- Traceability and decisions documents updated.

A release candidate additionally requires:

- Full Playwright suite on Chromium and WebKit mobile profiles.
- Lighthouse on a mobile profile: installable PWA pass; Performance at least 90, Accessibility at least 95, Best Practices at least 95; initial JavaScript budget agreed in `docs/ARCHITECTURE.md` (Recommended: at most 170 KB gzipped on the first route).
- Real-device checklist completed on at least one Android device (Chrome, installed) and one iPhone (Safari, installed), with evidence.
- Zero open critical or high defects.
- Dependency audit with no known high or critical vulnerabilities, or documented accepted risks.

### 11.6 Defect management

Defect log in `docs/testing/` (ID, title, severity S1 to S4, priority, requirement IDs, steps, expected, actual, evidence, environment, status, owner, fix commit, retest result). Severity: S1 safety, privacy or data-loss issue (including any invariant failure); S2 core flow broken; S3 degraded behaviour with workaround; S4 cosmetic. S1 and S2 block release. Every fixed defect gets a regression test.

### 11.7 Usability testing (Doc, NFR-03, ER-02, Table 5.2)

The agent prepares the protocol and instrumentation; the testing lead runs sessions.

- Participants: first-time, low-literacy adults. The document sets the pass criterion (at least 80% complete capture-to-confirmation without reading on-screen text). The participant count is not set, so Recommended minimum 10, and report it with the exact number.
- Consent before any recording (ER-02): consent script in Urdu, recorded consent, separate storage from data.
- Tasks: install and open the app, scan a prescription, understand and fix a flagged field, confirm schedule, hear and respond to an alarm, scan a box, ask a question.
- Measures: task completion, time on task, errors, assists needed, whether the participant read text, post-task comprehension questions, satisfaction.
- Instrumentation: a local-only, opt-in "usability mode" that records task timing and events on the device and exports as a file the researcher collects. It never sends data to any server and is off by default.

### 11.8 Non-functional verification

- NFR-02 performance: automated latency harness with `slow_provider`. Report p50, p95.
- NFR-04 reliability: an exhaustive negative test suite (hundreds of generated sequences via property-based testing) that tries to reach alarm creation without confirmation. Result must be 100%.
- NFR-05 portability: device and browser matrix with versions recorded.
- NFR-06 privacy: automated check that, after full journeys, server logs and server filesystem contain no image bytes, names, chat text or medicine data.

### 11.9 QC reviewer checklist (every pull request)

1. Does it cite requirement IDs and update the traceability file?
2. Are all invariants still enforced and tested?
3. Are errors handled with a spoken and visual Urdu message and a recovery path?
4. Any new network call, log line or storage write that could expose health data?
5. RTL, Urdu shaping, numerals, touch targets, contrast and emoji lint pass?
6. Tests cover the failure paths, not only the happy path?
7. Is the change within scope (Section 1.3)? Is any decision undocumented?
8. Bundle size, memory (image blobs revoked, object URLs released) and battery impact considered?

---

## 12. Security and privacy checklist

- Server routes stateless; no request or response bodies persisted or logged; log only request ID, route, status, latency, error code.
- HTTPS only, HSTS, strict Content-Security-Policy (no inline scripts except nonce'd), `Permissions-Policy` limited to camera, microphone and notifications for the app origin, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, frame-ancestors none.
- Input validation, size limits, rate limiting, timeouts, safe error messages.
- No third-party analytics, tag managers, CDNs or fonts. If any third-party resource is unavoidable, justify it in `docs/DECISIONS.md`.
- EXIF and location metadata stripped from all images before storage or upload.
- Service worker never caches API responses containing health data.
- Dependency pinning with lockfile; automated audit in CI; secrets only in environment files and host settings.
- Privacy notice in Urdu and English inside the app: what is stored on the device, what leaves the device for one model call, and how to delete everything.
- Medical disclaimer visible on the schedule, safety, chat and verification screens (SF-02).

---

## 13. Phased delivery plan with exit criteria

Mapped to the document's schedule (Table 5.5, MS-01, MS-06 to MS-08) for the development track.

| Phase | Deliverables | Exit criteria |
|---|---|---|
| 0. Spec ingestion | Repo skeleton, requirement index, discrepancy log (Section 2), traceability skeleton, CI pipeline, mock providers contract | Every requirement ID indexed; owner has reviewed discrepancy decisions. |
| 1. Foundations | Design tokens, fonts, i18n and RTL, component library, pictogram set v1, PWA shell (manifest, service worker, install flows), IndexedDB layer with migrations, speech service, app navigation | PWA installs on Android and iOS test devices; storage and speech unit-tested; design review passed. |
| 2. Extraction pipeline | Capture (F2), `/api/extract` with SSE, providers (mock, custom stub), voting (F4), safety engine (F5), progress UI | Voting and safety property tests pass; scenario fixtures drive the full pipeline; NFR-02 harness reports. |
| 3. Review, confirm, alarms | F6, F7, F8, alarm list, ring screen, notifications, TTS fallbacks, gating invariants | INV-01 to INV-03 suites green; real-device alarm checks recorded with honest limits. |
| 4. Verify, chat, manage | F9, F10, F11, F12 completion, emergency banner, grounded chat harness | INV-04 and INV-05 suites green; red-flag corpus 100% detected. |
| 5. Hardening | Accessibility, performance, security headers, rate limiting, error states, copy review, empty and offline states, README and runbook | Quality gates in Section 11.5 met except usability sessions. |
| 6. Release (MS-07, MS-08) | Testing document v1.0 with executed results, traceability matrix complete, usability protocol and report template, demo script, tagged release, deployment on production hosting | Release checklist (Section 14) signed by QA role and the owner. |

Plug-in step after the model is ready (owner-led, agent-assisted): implement the `custom` provider adapter, run the full scenario and E2E suites against it, record model version in `extraction_run.model_version`, and re-run NFR-02.

---

## 14. Release checklist and final deliverables

Code and product

- [ ] All functions F1 to F12 implemented and mapped in `docs/TRACEABILITY.md`
- [ ] All invariants INV-01 to INV-09 enforced and tested
- [ ] No placeholder text, no emojis, no inconsistent icons
- [ ] Gap screens (Section 10.6) designed and approved by the owner
- [ ] PWA installs on real Android (Chrome) and iPhone (Safari) devices; launches standalone; icons and splash correct
- [ ] Production deployment over HTTPS with security headers
- [ ] `MODEL_PROVIDER` documented; production configuration verified

Quality evidence

- [ ] Software Testing Document v1.0 completed (plan, cases, results, defect log, device matrix, performance results)
- [ ] Coverage and Lighthouse reports archived
- [ ] Axe and manual accessibility report archived
- [ ] Usability protocol, consent script and report template ready
- [ ] Open defects: zero S1 or S2

Documentation and evaluation readiness

- [ ] README, RUNBOOK, ARCHITECTURE, API, DESIGN_SYSTEM, DECISIONS, CHANGELOG complete
- [ ] Traceability matrix covers objective -> scope -> requirement -> design -> code -> test -> result
- [ ] Seed medical data status and review sign-off recorded (or the demonstration notice is active)
- [ ] Known limitations list prepared for the defence: background alarms (EXC-02), Urdu speech recognition and synthesis variance across devices, no cross-device sync (DD-03), seed data review status
- [ ] Demo script with scenario fixtures and a recorded fallback video

---

## Appendix A. Ready-to-use kickoff prompt for the agent

> You are the lead engineer, designer and QA lead for Rehbar e Sehat, a final year project PWA. Read `AGENT_GUIDE.md` (this guide) and `docs/spec/design-document.pdf` completely, including all figures. Do not write product code until you have produced: the requirement index, the discrepancy log with your proposed resolutions, the repository skeleton with CI, and a phased plan with test strategy. Then execute phase by phase. The AI model is being built separately: implement only the provider boundary and the mock. Follow the invariants and the stop-and-ask rules. After each phase, report: what was built, requirement IDs covered, test results, open defects, decisions taken, and questions for the owner.

## Appendix B. Requirement index (for traceability)

- Objectives: OBJ-01 to OBJ-09 (OBJ-02 to OBJ-04 are research track).
- Scope: SCP-01 to SCP-08 (SCP-02 and SCP-03 are research track).
- Functional: FR-01 to FR-10 (and inferred FR-11 to FR-13, see D-02).
- Non-functional: NFR-01 (research), NFR-02 to NFR-07.
- Data and interfaces: DIR-01, EIR-01 to EIR-06, INT-01 to INT-07 (INT-07 OCR is dropped, D-01).
- Legal, ethical, safety: PR-01, ER-01, ER-02 (research and usability), SF-01 to SF-03.
- Security design: SEC-01 to SEC-06. Decisions: DD-01 to DD-05. Risks: RSK-01 to RSK-06 (RSK-03 obsolete under D-01).
- Use cases: UC-01 to UC-12 (functions F1 to F12). Wireframes: FYP-W01 to FYP-W08.
- Test IDs: see Section 11.3.

## Appendix C. Core TypeScript types (Recommended starting point)

```ts
export type Language = 'ur' | 'en';
export type PrescriptionStatus = 'draft' | 'confirmed';
export type Confidence = 'high' | 'low';
export type Severity = 'low' | 'medium' | 'high';
export type WarningType = 'duplicate_ingredient' | 'interaction' | 'implausible_dose' | 'unreadable_field';
export type MatchStatus = 'match' | 'strength_mismatch' | 'not_in_prescription' | 'unreadable';
export type ExpiryStatus = 'valid' | 'expiring_soon' | 'expired' | 'unreadable';
export type DoseAction = 'taken' | 'snoozed' | 'missed';

export interface PrescriptionItem {
  item_id: string;
  prescription_id: string;
  medicine_id: string | null;
  medicine_name: string;            // brand name
  salt: string | null;              // extension (D-03)
  strength: string | null;          // extension
  quantity: string | null;          // extension (per dose)
  dosage: string | null;
  frequency: string | null;         // raw or normalised (BD, TDS, ...)
  food_timing: 'before' | 'after' | 'with' | null; // extension
  duration_days: number | null;
  confidence: Confidence;
  field_confidence: Partial<Record<'medicine_name'|'salt'|'quantity'|'frequency'|'food_timing'|'duration_days', Confidence>>;
  user_verified: boolean;
}

export interface SafetyWarning {
  warning_id: string;
  prescription_id: string;
  warning_type: WarningType;
  severity: Severity;
  message_ur: string;
  message_en: string;
  user_acknowledged: boolean;
}

export interface Alarm {
  alarm_id: string;
  item_id: string;
  box_id: string | null;
  alarm_time: string;               // HH:mm local
  repeat_days: string;              // e.g. "daily" or weekday list
  voice_text_ur: string;
  is_confirmed: boolean;            // must be true; guarded by INV-01
  is_active: boolean;
  start_date: string;               // extension (F7)
  end_date: string;                 // extension (F7)
}
```
