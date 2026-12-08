# Localization Review

The Urdu catalogue starts with text transcribed from the supplied wireframes. The items below are the `needs_review` list for a fluent Urdu reviewer. Items drafted for screens/controls not present in the wireframes are explicitly identified; they are not represented as owner-approved copy.

English strings are draft English equivalents of Urdu wireframe copy or guide-defined control labels. They were not silently machine-translated as final copy; review and approve them before release.

## needs_review

| Key                              | Source                         | Review note                                                                                   |
| -------------------------------- | ------------------------------ | --------------------------------------------------------------------------------------------- |
| `brand`                          | FYP-W01, PDF p. 96             | Check the brand spelling/diacritic against the approved logo.                                 |
| `homeDescription`                | FYP-W01, PDF p. 96             | Small wireframe text; verify exact wording and punctuation.                                   |
| `navigationLabel`                | Component library              | New accessible navigation name; fluent review required.                                       |
| `listening`                      | Voice control                  | New speech-state label; fluent review required.                                               |
| `processing`                     | Voice control                  | New speech-state label; fluent review required.                                               |
| `speaking`                       | Voice control                  | New speech-state label; fluent review required.                                               |
| `tileScan`                       | FYP-W01, PDF p. 96             | Confirm transcription and verb form.                                                          |
| `tilePrescriptions`              | FYP-W01, PDF p. 96             | Confirm exact wireframe wording.                                                              |
| `tileAsk`                        | FYP-W01, PDF p. 96             | Confirm exact wireframe wording.                                                              |
| `tileAlarms`                     | FYP-W01, PDF p. 96             | Confirm exact spelling and pluralization.                                                     |
| `emptyPrescriptions`             | FYP-W07, PDF p. 98             | Small empty-state copy; verify exact words.                                                   |
| `emptyAlarms`                    | FYP-W06, PDF p. 98             | Small empty-state copy; verify exact words.                                                   |
| `language`                       | Profile design gap             | New control label; approve because no Profile wireframe exists.                               |
| `installTitle`                   | Profile design gap             | New install guide copy; fluent review required.                                               |
| `installAction`                  | Profile design gap             | New Android install action; fluent review required.                                           |
| `iosInstallStepOne`              | Profile design gap             | New iOS installation instruction; verify Share-sheet wording.                                 |
| `iosInstallStepTwo`              | Profile design gap             | New iOS installation instruction; verify platform wording.                                    |
| `updateAvailable`                | PWA update flow                | New service-worker update message; fluent review required.                                    |
| `updateAction`                   | PWA update flow                | New service-worker update action; fluent review required.                                     |
| `updateError`                    | PWA update flow                | New service-worker error message; fluent review required.                                     |
| `installManual`                  | Profile design gap             | New browser-menu instruction; fluent review required.                                         |
| `installed`                      | Profile design gap             | New installed-state message; fluent review required.                                          |
| `installError`                   | Profile design gap             | New install error message; fluent review required.                                            |
| `serviceWorkerError`             | PWA fallback                   | New service-worker error message; fluent review required.                                     |
| `skipToContent`                  | Accessibility control          | New accessibility label; fluent review required.                                              |
| `confirmDialogDescription`       | Component library              | New confirmation dialog copy; fluent review required.                                         |
| `toastSaved`                     | Component library              | New confirmation feedback; fluent review required.                                            |
| `doctorPharmacist`               | Pictogram set v1               | Verify the professional-title wording before use.                                             |
| `speechUnavailable`              | Speech fallback                | New browser capability message; fluent review required.                                       |
| `speechInputError`               | Speech fallback                | New recognition error message; fluent review required.                                        |
| `speechOutputError`              | Speech fallback                | New playback fallback message; fluent review required.                                        |
| `typeInstead`                    | Speech fallback                | New typed-input fallback label; fluent review required.                                       |
| `listen`                         | FYP-W08, PDF p. 99             | Verify against the small playback control label.                                              |
| `timeEvening`                    | Pictogram set v1               | Not shown as a FYP-W05 slot; approve terminology before use.                                  |
| `foodBefore`                     | Pictogram set v1               | Custom pictogram label; approve terminology.                                                  |
| `foodAfter`                      | Pictogram set v1               | Custom pictogram label; approve terminology.                                                  |
| `foodWith`                       | Pictogram set v1               | Custom pictogram label; approve terminology.                                                  |
| `formTablet`                     | Pictogram set v1               | Custom medicine-form label; approve terminology.                                              |
| `formCapsule`                    | Pictogram set v1               | Custom medicine-form label; approve terminology.                                              |
| `formSyrup`                      | Pictogram set v1               | Custom medicine-form label; approve terminology.                                              |
| `formInjection`                  | Pictogram set v1               | Custom medicine-form label; approve terminology.                                              |
| `formDrops`                      | Pictogram set v1               | Custom medicine-form label; approve terminology.                                              |
| `formOintment`                   | Pictogram set v1               | Custom medicine-form label; approve terminology.                                              |
| `statusInformation`              | Component library              | New reusable state label; fluent review required.                                             |
| `statusCaution`                  | Component library              | New reusable state label; fluent review required.                                             |
| `statusDanger`                   | Component library              | New reusable state label; fluent review required.                                             |
| `confirm`                        | FYP-W03/FYP-W05                | Verify exact button wording from the screen images.                                           |
| `cancel`                         | FYP-W03/FYP-W05                | Verify exact back/cancel wording.                                                             |
| `edit`                           | FYP-W05/FYP-W06                | Verify exact action wording.                                                                  |
| `delete`                         | FYP-W07                        | Verify exact action wording.                                                                  |
| `details`                        | FYP-W07                        | Verify exact action wording.                                                                  |
| `scanNew`                        | FYP-W07                        | Verify exact action wording.                                                                  |
| `camera`                         | FYP-W02                        | Verify accessible label wording.                                                              |
| `microphone`                     | FYP-W08                        | Verify accessible label wording.                                                              |
| `speaker`                        | FYP-W08                        | Verify accessible label wording.                                                              |
| `medicineBox`                    | Pictogram set v1               | Verify standard Urdu term for the medicine package.                                           |
| `defaultMedicine`                | Figure B.22                    | Verify label for the default medicine pictogram.                                              |
| `doseCount`                      | Component library              | New pictogram label; fluent review required.                                                  |
| `emergency`                      | Component library              | Verify wording before use in the emergency pictogram.                                         |
| `storageError`                   | IndexedDB locale persistence   | New error message; fluent review required.                                                    |
| `capturePreviewAlt`              | Phase 2 capture UI             | New image description; confirm natural Urdu wording.                                          |
| `captureClear`                   | Phase 2 capture UI             | New clarity result; fluent review required.                                                   |
| `captureUnclear`                 | Phase 2 capture UI             | New clarity result; fluent review required.                                                   |
| `captureRetake`                  | Phase 2 capture UI             | New retake action; verify natural wording.                                                    |
| `captureRetakeSpoken`            | F2 clarity loop                | Spoken retake instruction drafted for this flow; review for clarity.                          |
| `captureTooLarge`                | F2 file validation             | New file-size error; fluent review required.                                                  |
| `captureUnsupported`             | F2 file validation             | New file-type error; fluent review required.                                                  |
| `captureCouldNotProcess`         | F2 preprocessing               | New processing error; fluent review required.                                                 |
| `capturePreparing`               | F2 preprocessing               | New progress status; fluent review required.                                                  |
| `captureFileLimit`               | F2 file validation             | New size-limit explanation; verify number formatting.                                         |
| `captureStorageError`            | F2 temporary local storage     | New IndexedDB error; fluent review required.                                                  |
| `extractStart`                   | F3 extraction action           | New action label; fluent review required.                                                     |
| `extractProgressTitle`           | F3 progress UI                 | New progress heading; fluent review required.                                                 |
| `extractStage_received`          | F3 progress UI                 | New stage announcement; fluent review required.                                               |
| `extractStage_preprocessing`     | F3 progress UI                 | New stage announcement; fluent review required.                                               |
| `extractStage_run_1`             | F3 progress UI                 | New stage announcement; fluent review required.                                               |
| `extractStage_run_2`             | F3 progress UI                 | New stage announcement; fluent review required.                                               |
| `extractStage_run_3`             | F3 progress UI                 | New stage announcement; fluent review required.                                               |
| `extractStage_voting`            | F4 progress UI                 | New stage announcement; fluent review required.                                               |
| `extractStage_safety`            | F5 progress UI                 | New stage announcement; fluent review required.                                               |
| `extractError_model_unavailable` | F3 offline path                | New service-availability message; fluent review required.                                     |
| `extractError_retake_photo`      | F3 retake path                 | New extraction retake message; fluent review required.                                        |
| `extractError_invalid_image`     | F2/F3 validation               | New validation error; fluent review required.                                                 |
| `extractError_too_large`         | F2/F3 file validation          | New size error; fluent review required.                                                       |
| `extractError_rate_limited`      | F3 abuse protection            | New rate-limit message; fluent review required.                                               |
| `extractError_internal`          | F3 error path                  | New generic processing message; fluent review required.                                       |
| `safetyNotChecked`               | INV-10, pending clinical data  | Required safety limitation copy; verify it clearly says no check was completed.               |
| `extractComplete`                | F3 completion status           | New completion message; fluent review required.                                               |
| `extractUnknownField`            | INV-02 unknown values          | New unknown-value label; fluent review required.                                              |
| `extractNoItems`                 | F3 empty result                | New empty-result message; confirm it does not imply medical advice.                           |
| `reviewFieldReviewed`            | F6 review                      | New confidence-resolution checkbox; fluent review required.                                   |
| `reviewSafetyChecked`            | F6 safety result               | New status copy; confirm it does not imply a guarantee of safety.                             |
| `reviewEditByVoice`              | F6 review                      | New voice-edit action; fluent review required.                                                |
| `reviewVoiceFoodTimingError`     | F6 voice edit                  | New recognition prompt; verify the three food-timing options are clear.                       |
| `prescriptionListDescription`    | FYP-W07, PDF p. 98             | Verify against the wireframe supporting line.                                                 |
| `prescriptionSavedSection`       | FYP-W07, PDF p. 98             | Verify exact section heading.                                                                 |
| `prescriptionRecordsCount`       | FYP-W07, PDF p. 98             | Confirm count wording and numeral presentation.                                               |
| `prescriptionNumber`             | FYP-W07, PDF p. 98             | Verify label and numbering direction.                                                         |
| `prescriptionStatusSaved`        | FYP-W07, PDF p. 98             | Verify status-chip wording.                                                                   |
| `prescriptionDateLabel`          | FYP-W07, PDF p. 98             | New label around a captured date; fluent review required.                                     |
| `prescriptionDetails`            | FYP-W07, PDF p. 98             | Verify action wording against the wireframe.                                                  |
| `prescriptionDelete`             | FYP-W07, PDF p. 98             | Verify action wording against the wireframe.                                                  |
| `prescriptionNewScan`            | FYP-W07, PDF p. 98             | Verify main action wording against the wireframe.                                             |
| `prescriptionPrivacyNotice`      | FYP-W07, PDF p. 98             | Verify exact notice text.                                                                     |
| `prescriptionDeleteTitle`        | F6/FYP-W07                     | New confirmation dialog; fluent review required.                                              |
| `prescriptionDeleteDescription`  | F6/FYP-W07, owner correction   | New explanation that linked alarms, images, and dose history are all deleted; verify clarity. |
| `prescriptionDeleteConfirm`      | FYP-W07                        | New destructive-action confirmation label; fluent review required.                            |
| `prescriptionDeleteCancel`       | FYP-W07                        | New dialog cancel label; fluent review required.                                              |
| `prescriptionDeleting`           | FYP-W07                        | New progress status; fluent review required.                                                  |
| `prescriptionDeleteError`        | FYP-W07                        | New storage error; fluent review required.                                                    |
| `prescriptionStorageError`       | FYP-W07                        | New local-storage error; fluent review required.                                              |
| `prescriptionDetailUnavailable`  | FYP-W07                        | New missing-record error; fluent review required.                                             |
| `prescriptionLoading`            | FYP-W07                        | New loading status; fluent review required.                                                   |
| `prescriptionSearchNoResults`    | FYP-W07                        | New search result state; fluent review required.                                              |
| `prescriptionSafetyNotChecked`   | INV-10/F6/FYP-W07              | Verify that it clearly means safety was not assessed.                                         |
| `prescriptionBack`               | FYP-W07                        | New navigation label; fluent review required.                                                 |
| `prescriptionMedicineList`       | FYP-W07                        | New detail-section heading; fluent review required.                                           |
| `prescriptionNoMedicineDetails`  | FYP-W07                        | New empty state; fluent review required.                                                      |
| `prescriptionCreateAlarms`       | F7/FYP-W07                     | New action; verify it implies alarms are created only from confirmed data.                    |
| `alarmRemoveBoxPhoto`            | F7 optional medicine-box photo | New photo-removal action; fluent review required.                                             |
| `alarmAudioUnavailable`          | F8 audio fallback              | New fallback message; verify it distinguishes unavailable speech and chime.                   |
| `reviewSafetyWarning`            | F6 review                      | New warning heading; verify severity and clinical meaning remain explicit.                    |
| `reviewAcknowledgeWarning`       | F6 review                      | New high-severity acknowledgement action; fluent review required.                             |
| `reviewWarningAcknowledged`      | F6 review                      | New acknowledgement state; fluent review required.                                            |
| `reviewAcknowledgeSafety`        | INV-10/F6                      | New tap acknowledgement for unchecked safety; verify it does not imply a clean result.        |
| `reviewSafetyAcknowledged`       | INV-10/F6                      | New acknowledgement state; fluent review required.                                            |
| `reviewReject`                   | F6 review                      | New reject-and-return action; verify it communicates discard behavior.                        |
| `reviewViewPrescription`         | F6 review                      | New image disclosure label; fluent review required.                                           |
| `reviewDraftUnavailable`         | F6 review                      | New missing-draft error; fluent review required.                                              |
| `reviewStorageError`             | F6 local storage               | New storage error; fluent review required.                                                    |
| `reviewRejectError`              | F6 local storage               | New rejection error; fluent review required.                                                  |
| `reviewConfirmError`             | F6 local storage               | New confirmation error; fluent review required.                                               |
| `alarmCreateTitle`               | FYP-W05/F7                     | New alarm-creation heading; verify against the wireframe.                                     |
| `alarmPreferencesTitle`          | F7 schedule setup              | New schedule-preferences heading; fluent review required.                                     |
| `alarmUsingSavedTimes`           | F7 schedule setup              | New notice that saved profile anchors are being used; fluent review required.                 |
| `alarmWakeTime`                  | FYP-W05/F7                     | Verify the wake-time field wording.                                                           |
| `alarmBreakfastTime`             | FYP-W05/F7                     | Verify the breakfast slot wording against the figure.                                         |
| `alarmLunchTime`                 | FYP-W05/F7                     | Verify the lunch slot wording against the figure.                                             |
| `alarmDinnerTime`                | FYP-W05/F7                     | Verify the dinner slot wording against the figure.                                            |
| `alarmSleepTime`                 | FYP-W05/F7                     | Verify the sleep-time field wording.                                                          |
| `alarmTime`                      | FYP-W05/F7                     | Verify alarm-time label.                                                                      |
| `alarmAddTime`                   | F7 schedule setup              | New add-time action; fluent review required.                                                  |
| `alarmBoxPhoto`                  | F7 optional medicine-box photo | Verify the photo description.                                                                 |
| `alarmChoosePhoto`               | F7 optional medicine-box photo | New photo selection action; fluent review required.                                           |
| `alarmPhotoSaved`                | F7 local storage               | Verify copy clearly states the photo stays on this device.                                    |
| `alarmOffsetPending`             | PH3-04                         | Verify the pending-review qualification and 30-minute wording.                                |
| `alarmUnknownFrequency`          | F7 frequency parsing           | New unresolved-frequency prompt; fluent review required.                                      |
| `alarmRequiredPreferences`       | F7 schedule setup              | New validation error; fluent review required.                                                 |
| `alarmRequiredTime`              | F7 schedule setup              | New validation error; fluent review required.                                                 |
| `alarmCreateAction`              | F7 schedule setup              | New save action; fluent review required.                                                      |
| `alarmCreated`                   | F7 schedule setup              | Verify local-save confirmation wording.                                                       |
| `alarmCreateError`               | F7 local storage               | New save error; fluent review required.                                                       |
| `alarmNotificationReminder`      | F8 notifications               | Verify the reminder does not promise background delivery.                                     |
| `alarmEnableNotifications`       | F8 notifications               | New notification permission action; fluent review required.                                   |
| `alarmNotificationsEnabled`      | F8 notifications               | New permission status; fluent review required.                                                |
| `alarmNotificationsDenied`       | F8 notifications               | New permission status; fluent review required.                                                |
| `alarmTodayCount`                | FYP-W06                        | Verify today's alarm-count label.                                                             |
| `alarmEditTime`                  | FYP-W06                        | Verify time-edit action and field label.                                                      |
| `alarmSaveTime`                  | FYP-W06                        | New edit-save action; fluent review required.                                                 |
| `alarmNoConfirmedSchedules`      | F7 confirmed-only gate         | Verify prompt clearly requires prescription confirmation.                                     |
| `alarmRingTitle`                 | F8 alarm ring                  | Verify against the alarm-ring design.                                                         |
| `alarmTaken`                     | F8 alarm ring                  | Verify the Taken action wording.                                                              |
| `alarmSnooze`                    | F8 alarm ring                  | Verify the 10-minute snooze wording.                                                          |
| `alarmMissed`                    | F8 alarm ring                  | Verify missed-dose state copy does not imply a clinical conclusion.                           |
| `alarmRepeatNotice`              | F8 alarm ring                  | New repeat announcement; fluent review required.                                              |
| `alarmSafetyNotChecked`          | INV-10/F8                      | Verify it clearly states safety was not assessed.                                             |
| `alarmPhotoNotVerified`          | F7 optional medicine-box photo | Verify photo is clearly labeled unverified.                                                   |
| `alarmWakeLockUnavailable`       | F8 screen wake lock            | New unsupported-feature notice; fluent review required.                                       |
| `alarmSpeakError`                | F8 speech fallback             | Verify chime fallback instructions.                                                           |
| `alarmChimeOnly`                 | F8 speech fallback             | Verify the label does not promise speech.                                                     |
| `alarmStart`                     | F7 schedule dates              | New start-date label; fluent review required.                                                 |
| `alarmEnd`                       | F7 schedule dates              | New end-date label; fluent review required.                                                   |
| `alarmActive`                    | FYP-W06                        | Verify active-state label.                                                                    |
| `alarmInactive`                  | FYP-W06                        | Verify inactive-state label.                                                                  |
| `alarmBackgroundLimit`           | EXC-02/F8                      | Verify the background-delivery limitation remains explicit.                                   |
| `alarmNotificationsUnsupported`  | F8 notifications               | New unsupported-feature notice; fluent review required.                                       |
| `alarmUpdateError`               | FYP-W06 local storage          | New update error; fluent review required.                                                     |
| `alarmActionError`               | F8 local storage               | New action error; fluent review required.                                                     |
| `alarmNotRinging`                | F8 alarm ring                  | New invalid-state message; fluent review required.                                            |
| `alarmSchedulerError`            | F8 scheduler                   | New scheduler error; fluent review required.                                                  |
| `alarmGenerateTimes`             | F7 schedule setup              | New schedule-generation action; fluent review required.                                       |
| `alarmDuration`                  | F7 schedule setup              | Verify duration label.                                                                        |
| `alarmAddFromSchedule`           | FYP-W06                        | Verify confirmed-schedule section heading.                                                    |
| `alarmAddAction`                 | FYP-W06                        | Verify add-alarm action wording.                                                              |
| `reviewSafetyStale`              | F6 review                      | New stale-result warning; fluent review required.                                             |
| `reviewRecheckSafety`            | F6 review                      | New safety recheck action; fluent review required.                                            |
| `reviewSafetyUpdateError`        | F6 local storage/API           | New safety recheck error; fluent review required.                                             |
| `profileVoiceSpeed`              | Profile design gap             | New preference label; verify it is clear that this changes spoken playback speed.             |
| `profileNumeralStyle`            | Profile design gap             | New number-format preference; verify Eastern/Western terminology.                             |
| `profileWestern`                 | Profile design gap             | New number-style option; verify terminology.                                                  |
| `profileEastern`                 | Profile design gap             | New number-style option; verify terminology.                                                  |
| `profileRepeatInterval`          | Owner Phase 3 decision         | New alarm setting; verify it describes the no-response repeat interval.                       |
| `profileRepeatIntervalDetail`    | Owner Phase 3 decision         | New default explanation; verify number and unit wording.                                      |
| `profileSaveSettings`            | Profile design gap             | New settings action; fluent review required.                                                  |
| `profileSaveError`               | Profile local storage          | New error message; fluent review required.                                                    |
| `profilePrivacyTitle`            | Profile design gap             | New privacy heading; fluent review required.                                                  |
| `profilePrivacyNotice`           | F10/SEC-02                     | Verify the local-storage and minimized-context statement accurately describes behavior.       |
| `profileDisclaimerTitle`         | F10/SEC-05                     | New disclaimer heading; fluent review required.                                               |
| `profileDisclaimer`              | F10/SEC-05                     | Verify the no-diagnosis/no-prescription statement.                                            |
| `profileAboutTitle`              | Profile design gap             | New about heading; fluent review required.                                                    |
| `profileAbout`                   | F11                            | Verify the description does not imply medical advice.                                         |
| `profileDeleteAllTitle`          | F11                            | New destructive action; fluent review required.                                               |
| `profileDeleteAllDescription`    | F11                            | Verify all local data types and permanent deletion are stated clearly.                        |
| `profileDeleteAllAction`         | F11                            | New destructive action label; fluent review required.                                         |
| `profileDeletingData`            | F11                            | New progress status; fluent review required.                                                  |
| `profileDeleteAllError`          | F11 local storage              | New error message; fluent review required.                                                    |
| `chatTitle`                      | FYP-W08/F10                    | Verify the heading stays limited to saved prescriptions.                                      |
| `chatDisclaimer`                 | FYP-W08/SEC-05                 | Verify disclaimer is clear and persistent.                                                    |
| `chatInputLabel`                 | FYP-W08                        | Verify the typed question label.                                                              |
| `chatSend`                       | FYP-W08                        | Verify the send action label.                                                                 |
| `chatStartVoice`                 | FYP-W08                        | Verify the voice-input action label.                                                          |
| `chatStopVoice`                  | FYP-W08                        | New stop-recording label; fluent review required.                                             |
| `chatListening`                  | F12 speech state               | Verify recording status copy.                                                                 |
| `chatInputFallback`              | F12 speech fallback            | Verify typed-input fallback wording.                                                          |
| `chatOffline`                    | F10 offline path               | Verify it says an internet connection is needed for an answer.                                |
| `chatFallback`                   | F10 grounding fallback         | Verify the fallback only promises answers about saved prescriptions.                          |
| `chatModelError`                 | F10 provider-unavailable path  | New service error; fluent review required.                                                    |
| `chatClear`                      | FYP-W08                        | Verify the clear-chat action.                                                                 |
| `chatClearTitle`                 | F10 local history              | New destructive confirmation title; fluent review required.                                   |
| `chatClearDescription`           | F10 local history              | Verify the local-only deletion explanation.                                                   |
| `chatEmergency`                  | INV-05                         | Verify emergency wording and Rescue 1122 reference with the owner.                            |
| `chatStorageError`               | F10 local history              | New storage error; fluent review required.                                                    |
| `verifyTitle`                    | F9 design gap                  | New page/history heading; fluent review required.                                             |
| `verifyInstructions`             | F9/SEC-02                      | Verify that photo transmission and minimal medicine data are described accurately.            |
| `verifyChooseImage`              | F9 camera flow                 | New image selection label; fluent review required.                                            |
| `verifyAction`                   | F9                             | New action label; fluent review required.                                                     |
| `verifyNoPrescription`           | F9 confirmed-only context      | Verify this requirement message.                                                              |
| `verifyImageRequired`            | F9                             | New validation message; fluent review required.                                               |
| `verifyError`                    | F9 provider/API                | New error message; fluent review required.                                                    |
| `verifyMatch`                    | F9 result                      | Verify wording does not imply clinical safety.                                                |
| `verifyStrengthMismatch`         | F9 result                      | Verify wording accurately describes a data mismatch.                                          |
| `verifyNotInPrescription`        | F9 result                      | Verify wording avoids treatment advice.                                                       |
| `verifyUnreadable`               | F9 result                      | Verify unreadable-state wording.                                                              |
| `verifyExpiryValid`              | F9 expiry result               | Verify the 30-day boundary statement.                                                         |
| `verifyExpirySoon`               | F9 expiry result               | Verify caution wording and 30-day interval.                                                   |
| `verifyExpiryExpired`            | F9 expiry result               | Verify danger wording and date phrasing.                                                      |
| `verifyExpiryUnreadable`         | F9 expiry result               | Verify unreadable-date wording.                                                               |
| `verifyHistorySaved`             | F9 local history               | New saved-status message; fluent review required.                                             |
| `verifyAttachAction`             | F9 alarm attachment            | Verify the photo attachment action is clear.                                                  |
| `verifyAttached`                 | F9 alarm attachment            | New saved-status message; fluent review required.                                             |
| `verifyAttachError`              | F9 local storage               | New error message; fluent review required.                                                    |
| `scanFrameTitle`                 | FYP-W02, PDF p. 96             | Verify the prescription-photo instruction against the wireframe wording.                      |
| `scanFramePrompt`                | FYP-W02, PDF p. 96             | Confirm framing instruction and natural Urdu phrasing.                                        |
| `scanClarityNotice`              | FYP-W02, PDF p. 96             | Verify the medicine-name and dose clarity warning.                                            |
| `reviewExtractedTitle`           | FYP-W03, PDF p. 43             | Verify the extracted-information card heading.                                                |
| `reviewExtractedSubtitle`        | FYP-W03, PDF p. 43             | Verify the instruction to confirm extracted information.                                      |
| `reviewMedicineDetails`          | FYP-W03, PDF p. 43             | Verify the medicine-details section heading.                                                  |
| `reviewInformationNotice`        | FYP-W03, PDF p. 43             | Check that the warning retains the figure's before-continuing meaning.                        |
| `alarmScheduleIntroTitle`        | FYP-W05, PDF p. 97             | Verify the instruction to check the schedule.                                                 |
| `alarmScheduleIntro`             | FYP-W05, PDF p. 97             | Verify the supporting line about checking details and times before creating alarms.           |
| `alarmDailySchedule`             | FYP-W05, PDF p. 97             | Verify the daily-schedule section heading.                                                    |
| `alarmScheduleCount`             | FYP-W05, PDF p. 97             | Verify pluralization and number formatting for the generated dose-time count.                 |
| `alarmSlotMorning`               | FYP-W05, PDF p. 97             | Verify the morning slot label.                                                                |
| `alarmSlotNoon`                  | FYP-W05, PDF p. 97             | Verify `دوپہر` is used for the noon/afternoon slot.                                           |
| `alarmSlotEvening`               | F7 schedule setup              | New optional slot label; review terminology.                                                  |
| `alarmSlotNight`                 | FYP-W05, PDF p. 97             | Verify the night slot label.                                                                  |
| `alarmToggleEnabled`             | FYP-W05, PDF p. 97             | Verify the alarm-enabled toggle label.                                                        |
| `alarmToggleDescription`         | FYP-W05, PDF p. 97             | Verify that the subtitle clearly requires time confirmation before alarm creation.            |
| `chatEmpty`                      | FYP-W08, PDF p. 99             | New empty-conversation state; confirm it is clear and not mistaken for an example answer.     |
| `profileVoiceCheckTitle`         | Profile design gap             | Voice diagnostic card has no dedicated wireframe; fluent review required.                     |
| `profileVoiceUrduFound`          | Profile design gap             | Verify voice name/language status wording.                                                    |
| `profileVoiceUrduMissing`        | Profile design gap             | Verify the no-Urdu-voice status and local install instructions.                               |
| `profileVoiceEnglishFound`       | Profile design gap             | Verify English voice status wording.                                                          |
| `profileRecognitionUrPk`         | Profile design gap             | Verify Urdu-PK speech-recognition availability wording.                                       |
| `profileRecognitionEnglish`      | Profile design gap             | Verify English speech-recognition availability wording.                                       |
| `profileVoiceTest`               | Profile design gap             | Verify the test-voice action label.                                                           |
| `profileUrduVoiceInstructions`   | Profile design gap             | Verify the device-specific Urdu voice installation heading.                                   |
| `profileUrduVoiceAndroid`        | Profile design gap             | Confirm Google Speech Services install steps are accurate and clear.                          |
| `profileUrduVoiceWindows`        | Profile design gap             | Confirm Urdu language and speech pack install steps are accurate and clear.                   |
| `profileUrduVoiceIos`            | Profile design gap             | Confirm iOS Settings, Accessibility, and Spoken Content navigation labels.                    |
| `alarmCheckTitle`                | Profile/Alarms design gap      | New alarm-diagnostic card heading; fluent review required.                                    |
| `alarmCheckSound`                | Profile/Alarms design gap      | Verify the sound-unlocked diagnostic wording.                                                 |
| `alarmCheckWakeLock`             | Profile/Alarms design gap      | Verify the screen wake-lock support wording.                                                  |
| `alarmCheckNext`                 | Profile/Alarms design gap      | Verify the next scheduled alarm status wording.                                               |
| `alarmTestAction`                | Profile/Alarms design gap      | Verify the test alarm action and its ten-second delay.                                        |
| `alarmTestLabel`                 | Profile/Alarms design gap      | Verify the test-only and no-record disclaimer.                                                |
| `profileScheduleAnchorNotice`    | Profile design gap / F7        | Confirm that these times are calculation anchors and do not create alarms themselves.         |
| `profileTimeRecalcTitle`         | Profile design gap / F1        | Verify the confirmation title for changing confirmed alarm times.                             |
| `profileTimeRecalcDescription`   | Profile design gap / F1        | Verify the copy clearly limits recomputation to existing confirmed-schedule alarms.           |
| `profileTimeRecalcEntry`         | Profile design gap / F1        | Check medicine/time interpolation and Urdu reading order.                                     |
| `profileTimeRecalcError`         | Profile design gap / F1        | Verify failure wording does not imply a successful save.                                      |
| `alarmBackgroundLimit`           | F8 / EXC-02                    | Verify that closed/suspended-browser alarm limitations are stated plainly.                    |

### Red-flag phrase review

The candidate phrase corpus is in `src/data/red-flag-phrases.ts` and is marked `pending_clinical_review`. The Urdu and Roman Urdu candidate phrases for chest pain, breathing difficulty, loss of consciousness, severe bleeding, seizure, suspected overdose/poisoning, and severe allergic reaction all require review by a fluent Urdu reviewer and a qualified clinician. These are drafts only and have not been clinically validated.
