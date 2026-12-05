# Architecture

Phase 0 records the approved boundaries; implementation begins only after owner approval.

## Layers

Follow `docs/AGENT_GUIDE.md` Section 5.1:

1. Presentation: Next.js App Router and React, Urdu-first RTL with an English toggle.
2. Application: capture, extraction client, review, schedule, alarm, verification, chat and speech services.
3. Browser APIs: camera, Web Speech, notifications, service worker and supported wake-lock behavior.
4. Server processing: route validation, voting, safety checks and provider interfaces.
5. Data: repositories over on-device IndexedDB; no server database for user health data.

Dependencies point downward. Presentation code does not import server modules; domain code remains framework-independent.

## Provider boundary

The model is built separately. Future provider work is limited to the specified `VisionProvider` and `ReasoningProvider` interfaces, mock provider and custom-provider stub. Gemini, Qwen, Reducto and other third-party model/OCR integrations are prohibited. The design-document conflicts are recorded in `docs/DECISIONS.md`.

## Persistence and privacy

Prescription images, alarms and chat history remain client-side. Requests send only the data required for an individual approved operation. Server routes must not persist or log request/response bodies. Medical seed files remain empty and carry `pending_clinical_review` until reviewed data is supplied and approved.

## Source mapping

The five-layer boundary is described in the guide Section 5.1 and design document Figures 4.2, 4.9 and 4.10. The data model is Figure 4.11. The source conflicts that limit implementation are PH0-01 through PH0-09 in `docs/DECISIONS.md`.
