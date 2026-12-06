# Phase 2 gap-closure evidence

## NFR-02 slow-provider latency

Command:

```powershell
npm exec vitest -- run tests/performance/nfr02-latency.test.ts --reporter=verbose --silent=false
```

Result: 20 concurrent pipeline samples with the guide's `slow_provider` scenario passed. First-progress p50 was 0.0088 ms and p95 was 0.0166 ms, measured from `runExtraction` invocation to its first progress callback. Full pipeline completion p50 was 2,148.98 ms and p95 was 2,155.84 ms. The API route's initial SSE `received` event is separately asserted to arrive within 2 seconds in `tests/unit/api-routes.test.ts`. These are local synthetic-provider results, not production-service latency.

## Privacy and local capture cleanup

`tests/unit/api-routes.test.ts` exercises the supported extraction and safety API paths with synthetic image bytes, a synthetic medicine name, and a synthetic patient name in the uploaded filename. It captures server console output; instruments common Node filesystem write entry points; and checks an isolated temporary log directory remains empty. No sentinel appears in logs, no writes are recorded, and the safety result remains `not_checked`. A chat-text sentinel supplied as an unsupported safety-route field is rejected without logging or persistence. A `/api/chat` route does not exist in this phase, so chat journey privacy is not yet in scope.

`tests/e2e/extraction.spec.ts` verifies both explicit discard and the extraction `retake_photo` rejection remove the temporary IndexedDB record and clear the rejected preview. Commands:

```powershell
npm run test:e2e -- --project=chromium-desktop --grep "discarding a capture"
npm run test:e2e -- --project=chromium-desktop --grep "retake_photo extraction rejection"
```

Result: 1 passed for each command.

## Section 8.6 mock-scenario coverage

The test fixtures implement all 19 named guide scenarios:

`clean_read`, `one_field_disagrees`, `medicine_missing_in_one_run`, `duplicate_ingredient`, `interaction_present`, `implausible_dose`, `unreadable_photo`, `two_valid_one_invalid`, `all_invalid_retake`, `provider_down`, `slow_provider`, `box_valid`, `box_expired`, `box_expiring_soon`, `box_wrong_medicine`, `box_strength_mismatch`, `chat_grounded`, `chat_off_topic`, and `chat_red_flag`.

The name/order equality assertion is in `tests/unit/extraction.test.ts`; pipeline, box, and reasoning behavior are exercised by scenario cases in the same suite. Fixtures are in `tests/fixtures/mock-scenarios.ts` and remain excluded from production output by `scripts/check-production-fixtures.mjs`.
