# API Boundary

This document records the source-defined route boundary only. No API route is implemented in Phase 0. Route contracts must be validated against `docs/AGENT_GUIDE.md` Section 8 and design document Table 4.1 before implementation.

| Route                | Source interface  | Source-defined purpose                                                                            |
| -------------------- | ----------------- | ------------------------------------------------------------------------------------------------- |
| `POST /api/extract`  | INT-01            | Receive a prescription image; stream progress and return a voted structured result with warnings. |
| `POST /api/safety`   | INT-02            | Receive a medicine list and return per-medicine warnings.                                         |
| `POST /api/verify`   | INT-03            | Receive a box image and saved medicines; return match and expiry results.                         |
| `POST /api/chat`     | INT-04            | Receive a question and context; return an answer and red-flag indicator.                          |
| `POST /api/translit` | INT-05            | Receive Urdu text and return Roman Urdu for speech.                                               |
| `GET /api/health`    | Guide Section 8.1 | Report route reachability without exposing provider details.                                      |

The browser must not receive provider API keys. Only the approved provider interfaces, mock and custom-provider stub may be used; no model or OCR service is integrated. INT-07 is indexed but constrained by the explicit no-OCR-integration decision. Data retention, validation, size limits, timeouts, rate limiting, error mapping and SSE behavior must follow the guide and be added to traceability before route implementation.
