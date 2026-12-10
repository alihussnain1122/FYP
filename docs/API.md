# API

The route contracts are implemented under `src/app/api/`. OpenAPI source is [openapi.yaml](./openapi.yaml). Routes do not persist or log request/response bodies; user records stay in browser storage. Provider keys are server-side. The current custom provider is an unconfigured stub, not a network client.

| Route                | Request / response                                                                    | Limits and behavior                                                                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/health`    | `{ reachable: boolean }`                                                              | `reachable` is true in mock mode only.                                                                                                                          |
| `POST /api/extract`  | Multipart image; `text/event-stream` progress/result/error                            | SSE extraction; bounded request, rate limit, timeout/retry behavior; only explicit user action submits the image.                                               |
| `POST /api/safety`   | JSON `{ medicines: [...] }`; deterministic safety result                              | At most 100 records and 64 KiB body; pending/unreviewed datasets return `not_checked`.                                                                          |
| `POST /api/verify`   | Multipart `image` and JSON-string `medicines` containing only item ID, name, strength | 8 MiB image limit; validates media signature; results include typed match/expiry status and `box_id`.                                                           |
| `POST /api/chat`     | JSON `{ question, language, medicines }`                                              | 16 KiB body, at most 50 context items; minimizes context, deterministic red-flag handling, and fixed fallback unless answer references valid supplied item IDs. |
| `POST /api/translit` | JSON `{ text }`; JSON `{ romanUrdu }`                                                 | At most 500 characters / 2 KiB body; uses provider boundary for Roman Urdu fallback.                                                                            |

JSON errors use `{ "error": { "code": "..." } }` with route-appropriate status and `Retry-After` on rate limiting. No route accepts authentication/session data from the client. Never submit health information to unrelated endpoints.

## Rate limiting

The `RateLimiter` interface currently selects process-local `InMemoryRateLimiter`. On serverless platforms counters are not shared across instances; it is best effort only. See `docs/DECISIONS.md` PH5-02.
