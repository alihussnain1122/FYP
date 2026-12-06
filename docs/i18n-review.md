# Localization Review

The Urdu catalogue starts with text transcribed from the supplied wireframes. The items below are the `needs_review` list for a fluent Urdu reviewer. Items drafted for screens/controls not present in the wireframes are explicitly identified; they are not represented as owner-approved copy.

English strings are draft English equivalents of Urdu wireframe copy or guide-defined control labels. They were not silently machine-translated as final copy; review and approve them before release.

## needs_review

| Key                              | Source                        | Review note                                                                     |
| -------------------------------- | ----------------------------- | ------------------------------------------------------------------------------- |
| `brand`                          | FYP-W01, PDF p. 96            | Check the brand spelling/diacritic against the approved logo.                   |
| `homeDescription`                | FYP-W01, PDF p. 96            | Small wireframe text; verify exact wording and punctuation.                     |
| `navigationLabel`                | Component library             | New accessible navigation name; fluent review required.                         |
| `listening`                      | Voice control                 | New speech-state label; fluent review required.                                 |
| `processing`                     | Voice control                 | New speech-state label; fluent review required.                                 |
| `speaking`                       | Voice control                 | New speech-state label; fluent review required.                                 |
| `tileScan`                       | FYP-W01, PDF p. 96            | Confirm transcription and verb form.                                            |
| `tilePrescriptions`              | FYP-W01, PDF p. 96            | Confirm exact wireframe wording.                                                |
| `tileAsk`                        | FYP-W01, PDF p. 96            | Confirm exact wireframe wording.                                                |
| `tileAlarms`                     | FYP-W01, PDF p. 96            | Confirm exact spelling and pluralization.                                       |
| `emptyPrescriptions`             | FYP-W07, PDF p. 98            | Small empty-state copy; verify exact words.                                     |
| `emptyAlarms`                    | FYP-W06, PDF p. 98            | Small empty-state copy; verify exact words.                                     |
| `language`                       | Profile design gap            | New control label; approve because no Profile wireframe exists.                 |
| `installTitle`                   | Profile design gap            | New install guide copy; fluent review required.                                 |
| `installAction`                  | Profile design gap            | New Android install action; fluent review required.                             |
| `iosInstallStepOne`              | Profile design gap            | New iOS installation instruction; verify Share-sheet wording.                   |
| `iosInstallStepTwo`              | Profile design gap            | New iOS installation instruction; verify platform wording.                      |
| `updateAvailable`                | PWA update flow               | New service-worker update message; fluent review required.                      |
| `updateAction`                   | PWA update flow               | New service-worker update action; fluent review required.                       |
| `updateError`                    | PWA update flow               | New service-worker error message; fluent review required.                       |
| `installManual`                  | Profile design gap            | New browser-menu instruction; fluent review required.                           |
| `installed`                      | Profile design gap            | New installed-state message; fluent review required.                            |
| `installError`                   | Profile design gap            | New install error message; fluent review required.                              |
| `serviceWorkerError`             | PWA fallback                  | New service-worker error message; fluent review required.                       |
| `skipToContent`                  | Accessibility control         | New accessibility label; fluent review required.                                |
| `confirmDialogDescription`       | Component library             | New confirmation dialog copy; fluent review required.                           |
| `toastSaved`                     | Component library             | New confirmation feedback; fluent review required.                              |
| `doctorPharmacist`               | Pictogram set v1              | Verify the professional-title wording before use.                               |
| `speechUnavailable`              | Speech fallback               | New browser capability message; fluent review required.                         |
| `speechInputError`               | Speech fallback               | New recognition error message; fluent review required.                          |
| `speechOutputError`              | Speech fallback               | New playback fallback message; fluent review required.                          |
| `typeInstead`                    | Speech fallback               | New typed-input fallback label; fluent review required.                         |
| `listen`                         | FYP-W08, PDF p. 99            | Verify against the small playback control label.                                |
| `timeEvening`                    | Pictogram set v1              | Not shown as a FYP-W05 slot; approve terminology before use.                    |
| `foodBefore`                     | Pictogram set v1              | Custom pictogram label; approve terminology.                                    |
| `foodAfter`                      | Pictogram set v1              | Custom pictogram label; approve terminology.                                    |
| `foodWith`                       | Pictogram set v1              | Custom pictogram label; approve terminology.                                    |
| `formTablet`                     | Pictogram set v1              | Custom medicine-form label; approve terminology.                                |
| `formCapsule`                    | Pictogram set v1              | Custom medicine-form label; approve terminology.                                |
| `formSyrup`                      | Pictogram set v1              | Custom medicine-form label; approve terminology.                                |
| `formInjection`                  | Pictogram set v1              | Custom medicine-form label; approve terminology.                                |
| `formDrops`                      | Pictogram set v1              | Custom medicine-form label; approve terminology.                                |
| `formOintment`                   | Pictogram set v1              | Custom medicine-form label; approve terminology.                                |
| `statusInformation`              | Component library             | New reusable state label; fluent review required.                               |
| `statusCaution`                  | Component library             | New reusable state label; fluent review required.                               |
| `statusDanger`                   | Component library             | New reusable state label; fluent review required.                               |
| `confirm`                        | FYP-W03/FYP-W05               | Verify exact button wording from the screen images.                             |
| `cancel`                         | FYP-W03/FYP-W05               | Verify exact back/cancel wording.                                               |
| `edit`                           | FYP-W05/FYP-W06               | Verify exact action wording.                                                    |
| `delete`                         | FYP-W07                       | Verify exact action wording.                                                    |
| `details`                        | FYP-W07                       | Verify exact action wording.                                                    |
| `scanNew`                        | FYP-W07                       | Verify exact action wording.                                                    |
| `camera`                         | FYP-W02                       | Verify accessible label wording.                                                |
| `microphone`                     | FYP-W08                       | Verify accessible label wording.                                                |
| `speaker`                        | FYP-W08                       | Verify accessible label wording.                                                |
| `medicineBox`                    | Pictogram set v1              | Verify standard Urdu term for the medicine package.                             |
| `defaultMedicine`                | Figure B.22                   | Verify label for the default medicine pictogram.                                |
| `doseCount`                      | Component library             | New pictogram label; fluent review required.                                    |
| `emergency`                      | Component library             | Verify wording before use in the emergency pictogram.                           |
| `storageError`                   | IndexedDB locale persistence  | New error message; fluent review required.                                      |
| `capturePreviewAlt`              | Phase 2 capture UI            | New image description; confirm natural Urdu wording.                            |
| `captureClear`                   | Phase 2 capture UI            | New clarity result; fluent review required.                                     |
| `captureUnclear`                 | Phase 2 capture UI            | New clarity result; fluent review required.                                     |
| `captureRetake`                  | Phase 2 capture UI            | New retake action; verify natural wording.                                      |
| `captureRetakeSpoken`            | F2 clarity loop               | Spoken retake instruction drafted for this flow; review for clarity.            |
| `captureTooLarge`                | F2 file validation            | New file-size error; fluent review required.                                    |
| `captureUnsupported`             | F2 file validation            | New file-type error; fluent review required.                                    |
| `captureCouldNotProcess`         | F2 preprocessing              | New processing error; fluent review required.                                   |
| `capturePreparing`               | F2 preprocessing              | New progress status; fluent review required.                                    |
| `captureFileLimit`               | F2 file validation            | New size-limit explanation; verify number formatting.                           |
| `captureStorageError`            | F2 temporary local storage    | New IndexedDB error; fluent review required.                                    |
| `extractStart`                   | F3 extraction action          | New action label; fluent review required.                                       |
| `extractProgressTitle`           | F3 progress UI                | New progress heading; fluent review required.                                   |
| `extractStage_received`          | F3 progress UI                | New stage announcement; fluent review required.                                 |
| `extractStage_preprocessing`     | F3 progress UI                | New stage announcement; fluent review required.                                 |
| `extractStage_run_1`             | F3 progress UI                | New stage announcement; fluent review required.                                 |
| `extractStage_run_2`             | F3 progress UI                | New stage announcement; fluent review required.                                 |
| `extractStage_run_3`             | F3 progress UI                | New stage announcement; fluent review required.                                 |
| `extractStage_voting`            | F4 progress UI                | New stage announcement; fluent review required.                                 |
| `extractStage_safety`            | F5 progress UI                | New stage announcement; fluent review required.                                 |
| `extractError_model_unavailable` | F3 offline path               | New service-availability message; fluent review required.                       |
| `extractError_retake_photo`      | F3 retake path                | New extraction retake message; fluent review required.                          |
| `extractError_invalid_image`     | F2/F3 validation              | New validation error; fluent review required.                                   |
| `extractError_too_large`         | F2/F3 file validation         | New size error; fluent review required.                                         |
| `extractError_rate_limited`      | F3 abuse protection           | New rate-limit message; fluent review required.                                 |
| `extractError_internal`          | F3 error path                 | New generic processing message; fluent review required.                         |
| `safetyNotChecked`               | INV-10, pending clinical data | Required safety limitation copy; verify it clearly says no check was completed. |
| `extractComplete`                | F3 completion status          | New completion message; fluent review required.                                 |
| `extractUnknownField`            | INV-02 unknown values         | New unknown-value label; fluent review required.                                |
| `extractNoItems`                 | F3 empty result               | New empty-result message; confirm it does not imply medical advice.             |
