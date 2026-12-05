# Requirements Index

Source: `docs/spec/design-document.pdf`. Page references below are PDF page numbers (not printed page numbers). Figure references identify the source figure on that PDF page.

> **FR-11 to FR-13 correction:** All three are defined in Table 2.2 (PDF p. 19). This contradicts the Phase 0 instruction and guide D-02, which say they are undefined or assign alternate meanings. The PDF table definitions are indexed below; see `docs/DECISIONS.md`.

## Objectives

| ID     | One-line description                                                                                                        | Source               |
| ------ | --------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| OBJ-01 | Enable a low-literacy user to capture, understand and act on a handwritten prescription using camera, microphone and voice. | PDF p. 12, Table 1.2 |
| OBJ-02 | Collect and annotate 1,000 handwritten prescription images from at least 100 doctors with field-level ground truth.         | PDF p. 12, Table 1.2 |
| OBJ-03 | Fine-tune an extraction model and compare per-field accuracy with the current pipeline on the same held-out test set.       | PDF p. 12, Table 1.2 |
| OBJ-04 | Improve the fine-tuned model through error analysis until accuracy matches or exceeds the baseline.                         | PDF p. 12, Table 1.2 |
| OBJ-05 | Reduce unreviewed extraction errors by flagging fields on which repeated runs disagree.                                     | PDF p. 12, Table 1.2 |
| OBJ-06 | Flag duplicate active ingredients, interactions and implausible doses before schedule confirmation.                         | PDF p. 12, Table 1.2 |
| OBJ-07 | Prevent alarms without explicit confirmation and escalate emergency symptoms to Rescue 1122.                                | PDF p. 12, Table 1.2 |
| OBJ-08 | Let the user check a pharmacy box against saved medicines and read its expiry date.                                         | PDF p. 12, Table 1.2 |
| OBJ-09 | Provide a bilingual voice-and-text assistant that answers only from the user's saved prescriptions.                         | PDF p. 12, Table 1.2 |

## Scope

| ID     | One-line description                                                                                 | Source               |
| ------ | ---------------------------------------------------------------------------------------------------- | -------------------- |
| SCP-01 | Photo, gallery and PDF prescription capture with voice-first bilingual interaction.                  | PDF p. 13, Table 1.3 |
| SCP-02 | Collection and annotation of 1,000 prescription images from 100 doctors.                             | PDF p. 13, Table 1.3 |
| SCP-03 | Fine-tuning and benchmarking an extraction model against the current pipeline.                       | PDF p. 13, Table 1.3 |
| SCP-04 | Self-consistency voting that flags low-confidence fields.                                            | PDF p. 13, Table 1.3 |
| SCP-05 | Grounding and safety checks for duplicates, interactions and implausible doses.                      | PDF p. 13, Table 1.3 |
| SCP-06 | Confirmation-gated alarms with medicine photo, Urdu alert, snooze, dose log and red-flag escalation. | PDF p. 13, Table 1.3 |
| SCP-07 | Pharmacy-box match and expiry verification.                                                          | PDF p. 13, Table 1.3 |
| SCP-08 | Grounded bilingual voice-and-text assistant.                                                         | PDF p. 13, Table 1.3 |

## Functional requirements

| ID    | One-line description                                                                                                                                          | Source                                      |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| FR-01 | Allow capture or upload of a prescription photo or PDF.                                                                                                       | PDF p. 19, Table 2.2                        |
| FR-02 | Extract brand name, salt, quantity, frequency, food timing and duration as structured data.                                                                   | PDF p. 19, Table 2.2                        |
| FR-03 | Run extraction several times and flag medicines whose runs disagree for user confirmation.                                                                    | PDF p. 19, Table 2.2                        |
| FR-04 | Let the user review and correct flagged fields before confirmation.                                                                                           | PDF p. 19, Table 2.2                        |
| FR-05 | Check extracted prescriptions for duplicate active ingredients, interactions and implausible doses.                                                           | PDF p. 19, Table 2.2                        |
| FR-06 | Show every safety warning and its severity before confirmation is possible.                                                                                   | PDF p. 19, Table 2.2                        |
| FR-07 | Create alarms only after explicit user confirmation of the schedule.                                                                                          | PDF p. 19, Table 2.2                        |
| FR-08 | Ring each due alarm with the saved medicine photo and spoken announcement, and support snooze.                                                                | PDF p. 19, Table 2.2                        |
| FR-09 | Let the user scan a medicine box and report saved-medicine match and expiry status.                                                                           | PDF p. 19, Table 2.2                        |
| FR-10 | Answer only from saved user data and show a Rescue 1122 emergency banner for red-flag symptoms.                                                               | PDF p. 19, Table 2.2                        |
| FR-11 | Keep prescription images, alarms and chat history on-device, with no server database storage.                                                                 | PDF p. 19, Table 2.2                        |
| FR-12 | Log each dose as taken, missed or snoozed; owner-approved interpretation also traces FR-12 to Function 11 management of saved alarms and saved prescriptions. | PDF p. 19, Table 2.2; owner decision PH0-06 |
| FR-13 | Fine-tune the extraction model on the 1,000-image research dataset and evaluate it with the existing per-field harness.                                       | PDF p. 19, Table 2.2                        |

## Non-functional requirements

| ID     | One-line description                                                                                                                       | Source               |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------ | -------------------- |
| NFR-01 | Fine-tuned model per-field accuracy on held-out data must be at least that of the current pipeline.                                        | PDF p. 20, Table 2.3 |
| NFR-02 | For 95% of normal-network extraction requests, first progress arrives within 2 seconds and final result within the 180-second route limit. | PDF p. 20, Table 2.3 |
| NFR-03 | At least 80% of first-time low-literacy participants complete capture-to-confirmation without reading on-screen text.                      | PDF p. 20, Table 2.3 |
| NFR-04 | No alarm is created without a user confirmation action in 100% of tested cases.                                                            | PDF p. 20, Table 2.3 |
| NFR-05 | PWA installs and runs on the two latest major Chrome and Safari versions on Android and iOS.                                               | PDF p. 20, Table 2.3 |
| NFR-06 | 100% of images, alarms and chat history stay in client-side storage.                                                                       | PDF p. 20, Table 2.3 |
| NFR-07 | Extraction still returns a result through remaining steps when Reducto or the primary provider is unavailable.                             | PDF p. 20, Table 2.3 |

## Data and external interface requirements

| ID     | One-line description                                                                                              | Source               |
| ------ | ----------------------------------------------------------------------------------------------------------------- | -------------------- |
| DIR-01 | Store each alarm with a unique ID, medicine fields, photo key, schedule and dose log.                             | PDF p. 22, Table 2.4 |
| EIR-01 | Send an image to the extraction route and receive streamed progress plus a structured result and safety warnings. | PDF p. 22, Table 2.4 |
| EIR-02 | Send a medicine list to the safety route and receive warnings.                                                    | PDF p. 22, Table 2.4 |
| EIR-03 | Send a box photo and saved medicines to the verification route and receive match and expiry results.              | PDF p. 22, Table 2.4 |
| EIR-04 | Send chat messages to the chat route and receive a reply with a red-flag indicator.                               | PDF p. 22, Table 2.4 |
| EIR-05 | Send Urdu text to transliteration when no Urdu voice is available on-device.                                      | PDF p. 22, Table 2.4 |
| EIR-06 | Use browser speech recognition/synthesis and the Notification API with a service worker.                          | PDF p. 22, Table 2.4 |

## Privacy, ethics and safety

| ID    | One-line description                                                                               | Source               |
| ----- | -------------------------------------------------------------------------------------------------- | -------------------- |
| PR-01 | Remove patient names, phone numbers and identity numbers from images before storage or annotation. | PDF p. 23, Table 2.5 |
| ER-01 | Obtain doctor and clinic consent before using prescriptions for training or evaluation.            | PDF p. 23, Table 2.5 |
| ER-02 | Obtain participant consent before using voice recordings.                                          | PDF p. 23, Table 2.5 |
| SF-01 | Mark unreadable fields unknown rather than guessing a dose or schedule.                            | PDF p. 23, Table 2.5 |
| SF-02 | Do not diagnose or prescribe; remind users to confirm instructions with a doctor or pharmacist.    | PDF p. 23, Table 2.5 |
| SF-03 | Never activate a schedule automatically; every change requires explicit confirmation.              | PDF p. 23, Table 2.5 |

## Interfaces

| ID     | One-line description                                                                                       | Source               |
| ------ | ---------------------------------------------------------------------------------------------------------- | -------------------- |
| INT-01 | Client sends prescription image to extraction and receives progress events and voted result with warnings. | PDF p. 29, Table 4.1 |
| INT-02 | Client sends medicine list to safety route and receives per-medicine warnings.                             | PDF p. 29, Table 4.1 |
| INT-03 | Client sends box photo and saved medicines to verification and receives match/expiry results.              | PDF p. 29, Table 4.1 |
| INT-04 | Client sends question and context to chat and receives answer plus red-flag indicator.                     | PDF p. 29, Table 4.1 |
| INT-05 | Client sends Urdu text to transliteration and receives Roman Urdu for speech.                              | PDF p. 29, Table 4.1 |
| INT-06 | Server routes make vision and reasoning model calls to a model service.                                    | PDF p. 29, Table 4.1 |
| INT-07 | Extraction route uploads a file to an OCR service and receives best-effort auxiliary OCR text.             | PDF p. 29, Table 4.1 |

## Project and research requirements

| ID    | One-line description                                                                                                         | Source                                     |
| ----- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| RQ-01 | Compare baseline and fine-tuned extraction using a held-out test set and identical per-field scoring; report error analysis. | PDF p. 33, Table 4.5; PDF p. 48, Table 5.2 |

## Security and privacy controls

| ID     | One-line description                                                                                                  | Source               |
| ------ | --------------------------------------------------------------------------------------------------------------------- | -------------------- |
| SEC-01 | Keep model/OCR clients in server code; route calls through server endpoints so keys do not reach the browser.         | PDF p. 44, Table 4.6 |
| SEC-02 | Keep images, alarms and chat in client storage; send only call-required data over HTTPS.                              | PDF p. 44, Table 4.6 |
| SEC-03 | Make alarm creation reachable only after schedule confirmation.                                                       | PDF p. 44, Table 4.6 |
| SEC-04 | Check every extraction against reference and interaction tables before confirmation.                                  | PDF p. 44, Table 4.6 |
| SEC-05 | Ground assistant responses in saved data, use a safe fallback otherwise, and show Rescue 1122 banner for emergencies. | PDF p. 44, Table 4.6 |
| SEC-06 | De-identify images before research annotation/storage and log consent.                                                | PDF p. 44, Table 4.6 |

## Design decisions

| ID    | One-line description                                                                    | Source               |
| ----- | --------------------------------------------------------------------------------------- | -------------------- |
| DD-01 | Run extraction three times and compare predictions to reveal uncertain fields.          | PDF p. 45, Table 4.7 |
| DD-02 | Use OCR only as optional auxiliary context.                                             | PDF p. 45, Table 4.7 |
| DD-03 | Store application data on-device rather than using a server database.                   | PDF p. 45, Table 4.7 |
| DD-04 | Require explicit confirmation before creating any alarm.                                | PDF p. 45, Table 4.7 |
| DD-05 | Keep fine-tuning as a gated research track and adopt only if it meets/exceeds baseline. | PDF p. 45, Table 4.7 |

## Risks

| ID     | One-line description                                             | Source               |
| ------ | ---------------------------------------------------------------- | -------------------- |
| RSK-01 | Risk of collecting fewer than 100 doctors or 1,000 images.       | PDF p. 49, Table 5.4 |
| RSK-02 | Risk that the fine-tuned model does not reach baseline accuracy. | PDF p. 49, Table 5.4 |
| RSK-03 | Risk that the Gemini API is unavailable or rate-limited.         | PDF p. 49, Table 5.4 |
| RSK-04 | Risk that doctors decline to share samples.                      | PDF p. 49, Table 5.4 |
| RSK-05 | Risk that free GPU quota is insufficient.                        | PDF p. 49, Table 5.4 |
| RSK-06 | Risk that OCR text misleads extraction on some handwriting.      | PDF p. 49, Table 5.4 |

## Use cases

| ID    | One-line description                                             | Source                                      |
| ----- | ---------------------------------------------------------------- | ------------------------------------------- |
| UC-01 | Obtain camera permission before prescription capture.            | PDF p. 33, Table 4.3; PDF p. 57, Figure B.1 |
| UC-02 | Capture or upload a prescription photo or PDF.                   | PDF p. 33, Table 4.3; PDF p. 60, Figure B.4 |
| UC-03 | Extract prescription data and prepare a voted result for review. | PDF p. 33, Table 4.3; PDF p. 63, Figure B.7 |
| UC-06 | Review, correct and confirm a schedule.                          | PDF p. 73, Figure B.17                      |

## Wireframes

| ID      | One-line description                | Source                 |
| ------- | ----------------------------------- | ---------------------- |
| FYP-W01 | Home screen.                        | PDF p. 96, Figure B.40 |
| FYP-W02 | Scan prescription screen.           | PDF p. 96, Figure B.40 |
| FYP-W03 | Prescription details/review screen. | PDF p. 43, Figure 4.13 |
| FYP-W04 | Safety check screen.                | PDF p. 97, Figure B.41 |
| FYP-W05 | Medicine schedule screen.           | PDF p. 97, Figure B.41 |
| FYP-W06 | Medicine alarms screen.             | PDF p. 98, Figure B.42 |
| FYP-W07 | Saved prescriptions screen.         | PDF p. 98, Figure B.42 |
| FYP-W08 | Ask about health/chat screen.       | PDF p. 99, Figure B.43 |

## Index notes

- The PDF explicitly uses UC-01, UC-02, UC-03 and UC-06. Other Appendix B items are labelled as functions/figures rather than UC identifiers; no additional UC IDs have been invented.
- The PDF source explicitly includes vendor-specific model and OCR requirements. The owner prohibition on Gemini, Qwen, Reducto and third-party model integration takes precedence for implementation; these IDs remain traceable but constrained. See `docs/DECISIONS.md`.
- The guide's seed-data rule is retained: any future seed medical data must be marked `pending_clinical_review`. No medical data is created in Phase 0.
- Clinical reviewer: `TBD (owner to assign a doctor or pharmacist)`.
- Owner decision (2026-12-06): Function 11 includes saved alarms (FYP-W06) and saved prescriptions (FYP-W07); both management surfaces are traced to FR-12 in addition to the verbatim dose-log requirement in Table 2.2.
