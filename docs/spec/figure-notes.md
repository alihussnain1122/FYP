# Figure reading notes

These notes transcribe the requested rendered PDF pages. Page references are PDF page numbers and `page-NNN.png` names in `docs/spec/figures/`; printed page numbers are included in parentheses when visible. Diagram content is recorded as drawn, not harmonized with the guide. Where an Appendix B caption and its sequence-diagram content disagree, both are reported; the owner-directed rule is to use the activity diagram/state machine as authoritative.

## Core figures

### Figure 4.4 — extraction activity, PDF p. 34 (`page-034.png`, printed p. 26)

Start -> Receive captured image -> Preprocess: resize, normalise, canvas render -> decision “Model service reachable?”

- No -> Show offline message via voice and icon -> End.
- Yes -> Build structured extraction request -> Model call 1, Model call 2, Model call 3 (parallel) -> Collect responses -> Parse each response into JSON -> decision “At least 2 valid responses?”
  - Yes -> Pass valid outputs to voting stage -> End.
  - No -> decision “Retry count below limit?”
    - Yes -> retry the model-call/collection/parsing path.
    - No -> Ask user to retake clearer photo -> End.

### Figure 4.5 — extraction state machine, PDF p. 35 (`page-035.png`, printed p. 27)

Initial -> `WaitingForImage`. `Upload prescription` loops to `WaitingForImage`; otherwise `Validate image` -> `ImageReceived` -> `Preprocessing` (`Prepare image`) -> `RunningModel`.

- `First run` -> `Prediction1`; `Second run` -> `Prediction2`; `Third run` -> `Prediction3`.
- `Model processing failed` from `RunningModel` -> `Error`; `Retry` from `Error` returns to `WaitingForImage`.
- `Invalid image` from `Preprocessing` -> `Error`.
- `Compare results` -> `ComparePredictions` -> `Calculate agreement` -> `EstimateConfidence` -> decision:
  - `Confidence acceptable` -> `DataExtracted` -> `Show extracted data` -> `WaitingForConfirmation`.
  - `Confidence low` -> `NeedsUserReview` -> `Flag uncertain fields` -> `WaitingForConfirmation`.
- `Continue to review and confirm` leaves `WaitingForConfirmation` and reaches the final state.

### Figure 4.11 — ER/data model, PDF p. 40 (`page-040.png`, printed p. 32)

The diagram labels the schema “Rehbar-e-Sehat — ER Diagram (on-device IndexedDB schema).” Its notation says `PK` is primary key, `FK` is foreign key (italic), and `||` / crow's-foot marks cardinality. A note says all tables live on-device in IndexedDB (no server-side DB). It also states `EXTRACTION_RUN` stores the three runs of the custom-trained vision model (`model_version`) for self-consistency voting, and `ALARM` is created only when `PRESCRIPTION.status = confirmed` (gated confirmation).

Entities and visible fields:

- `USER_PROFILE`: `user_id : string (PK)`, `name : string`, `preferred_language : string`, `voice_speed : float`, `created_at : datetime`.
- `PRESCRIPTION`: `prescription_id : string (PK)`, `user_id : string (FK)`, `image_blob : blob`, `captured_at : datetime`, `doctor_name : string`, `status : enum(draft/confirmed)`, `has_low_conf_fields : bool`.
- `EXTRACTION_RUN`: `run_id : string (PK)`, `prescription_id : string (FK)`, `run_no : int (1-3)`, `model_version : string`, `raw_output : json`, `created_at : datetime`.
- `PRESCRIPTION_ITEM`: `item_id : string (PK)`, `prescription_id : string (FK)`, `medicine_id : string (FK)`, `medicine_name : string`, `dosage : string`, `frequency : string`, `duration_days : int`, `confidence : enum(high/low)`, `user_verified : bool`.
- `SAFETY_WARNING`: `warning_id : string (PK)`, `prescription_id : string (FK)`, `warning_type : enum`, `severity : enum`, `message_ur : text`, `user_acknowledged : bool`.
- `ALARM`: `alarm_id : string (PK)`, `item_id : string (FK)`, `box_id : string (FK)`, `alarm_time : time`, `repeat_days : string`, `voice_text_ur : text`, `is_confirmed : bool`, `is_active : bool`.
- `ALARM_LOG`: `log_id : string (PK)`, `alarm_id : string (FK)`, `triggered_at : datetime`, `user_action : enum(taken/snoozed/missed)`.
- `MEDICINE_BOX`: `box_id : string (PK)`, `item_id : string (FK)`, `box_image : blob`, `expiry_date : date`, `scanned_at : datetime`, `match_status : enum`.
- `MEDICINE_REFERENCE`: `medicine_id : string (PK)`, `brand_name : string`, `active_ingredient : string`, `strength : string`, `dosage_form : string`, `manufacturer : string`, `drap_reg_no : string`.
- `INTERACTION_RULE`: `rule_id : string (PK)`, `medicine_a_id : string (FK)`, `medicine_b_id : string (FK)`, `severity : enum`, `description : text`.
- `CHAT_MESSAGE`: `message_id : string (PK)`, `user_id : string (FK)`, `role : enum(user/assistant)`, `message_text : text`, `language : string`, `created_at : datetime`.

Visible relations: a user has prescriptions and chat messages; a prescription has three extraction runs, contains prescription items, and raises safety warnings; medicine reference identifies prescription items; interaction rules connect medicine A and medicine B; an item schedules alarms and is verified by a medicine box; a box is shown in an alarm; an alarm records dose actions in `ALARM_LOG`.

### Figure 4.12 — user flow, PDF p. 42 (`page-042.png`, printed p. 34)

Legend: rounded oval = Start/End; rectangle = Process/screen; diamond = Decision; bold rectangle = Custom-trained model step.

Common beginning: Start -> Open Rehbar-e-Sehat PWA (allow camera + mic, Urdu voice greeting) -> Home screen (large icons + spoken Urdu guidance) -> decision “User selects action?”

**Scan prescription branch**

Capture photo of handwritten prescription (camera) -> decision **“Image clear enough?”**

- No -> Urdu voice prompt: retake a clear photo -> return to capture.
- Yes -> Custom-trained vision model extracts medicine, dosage, frequency, duration (3 independent inference runs) -> Self-consistency voting (field-by-field majority); disagreeing fields tagged low-confidence -> Medical safety pass: duplicate ingredients, implausible dosage, unsafe combinations (reference list) -> Show extracted schedule + warnings, read aloud in Urdu -> decision “User confirms schedule?”
  - No -> User edits flagged fields (tap/voice) or re-scans -> return to review/capture.
  - Yes -> Save prescription + images on-device (IndexedDB) -> Create medication alarms (only after confirmation) -> Alarms scheduled — app waits for dose time -> Alarm rings: medicine-box photo + spoken Urdu reminder -> decision “User response?”
    - `Taken` -> Log dose as taken in history -> End.
    - `Snooze / no response` -> Snooze: alarm rings again after delay -> loop to alarm response.

The “Medical safety pass” is a **process rectangle**, not a decision diamond: the figure shows no pass/fail branch, threshold, or named outcome at this point.

**Medicine-box branch**

Scan pharmacy medicine box (camera) -> Custom-trained model reads medicine name + expiry date -> decision “Matches a medicine in saved prescription?”

- No -> Warn user in Urdu (wrong medicine / expired) -> End.
- Yes -> decision “Medicine expired?”
  - Yes -> same Urdu warning -> End.
  - No -> Mark verified, attach box photo to alarm, speak confirmation in Urdu -> End.

**Voice-chat branch**

Tap mic and ask question in Urdu -> Browser speech-to-text converts voice to text -> decision “Question about my saved prescriptions?”

- No -> Safe fallback (Urdu; visible text is partly clipped at the right edge: `[UNREADABLE]`) -> End.
- Yes -> Answer generated using ONLY user's saved prescription data -> Browser text-to-speech reads answer aloud (Urdu / Roman Urdu) -> decision “Ask another question?”
  - Yes -> return to tap mic and ask.
  - No -> End.

## Appendix B — F2 to F8 diagrams

### F2 Capture prescription — PDF pp. 60-62 (`page-060.png` to `page-062.png`)

**Figure B.4, use case (p. 60):** actor `Patient`; system `Rehbar-e-Sehat System`; `Capture Prescription` is the central use case. `Retake Photo` and `Pick Image or PDF from Gallery` extend it; it includes `Preview Captured Image` and `Resize Image`.

**Figure B.5, activity (p. 61):** Start -> User taps Capture Prescription icon -> decision `Capture source?`.

- `Gallery or PDF` -> Select file, render with pdf.js -> Show preview.
- `Camera` -> Open camera with guide frame -> User positions prescription inside frame -> Check image quality: blur, lighting, glare -> decision `Quality acceptable?`
  - Yes -> Capture image -> Show preview.
  - No -> Urdu voice prompt: retake photo -> return to positioning.

Both paths reach decision `User accepts photo?`; Yes -> Store image temporarily in IndexedDB -> Send to extraction pipeline -> End. No -> return to capture/positioning. (The visible flow does not label an EXIF operation.)

**Figure B.6, sequence (p. 62; captioned Capture Prescription):** lifelines `user : User`, `ui : PWA UI`, `logic : AppLogic`, `model : CustomModel`, `db : IndexedDB`. UI sends `extractPrescription(imageId)` to logic; logic calls `get(imageId)` on DB and receives image; `preprocess(image)`; `healthCheck()` and `serviceStatus`. `alt [model service unreachable]`: `extractionFailed(offline)` then `showOfflineMessage(voice and icon)`. `alt [model service reachable]`: loop `[[retry count below limit and valid responses fewer than 2]]`; `buildExtractionRequest(image)`; parallel `infer(request, run 1)`, `infer(request, run 2)`, `infer(request, run 3)` and responses 1-3; `parseToJson(responses)`. `alt [[at least 2 valid responses]]` -> `startVoting(validOutputs)`; `alt [[fewer than 2 valid responses]]` -> `extractionFailed(unreadable)` -> `askRetakeClearerPhoto()`.

### F3 Extract prescription — PDF pp. 63-66 (`page-063.png` to `page-066.png`)

**Figure B.7, use case (p. 63):** actor `Patient`; system boundary `Rehbar-e-Sehat System`; use case `Extract Prescription Data`; included: `Stream Progress to User`, `Run Multiple Vision-Model Reads`, `Capture Prescription`; extended: `Run OCR Preprocessing`. External actors shown as `AI Model Service (Gemini/Qwen)` and `OCR Service (Reducto)`. These provider names are transcribed from the drawing; they conflict with the owner-approved provider boundary and are not an authorization to integrate them.

**Figure B.8, activity (p. 64):** Start -> Receive captured image -> Preprocess: resize, normalise, canvas render -> decision `Model service reachable?`. No -> Show offline message via voice and icon -> End. Yes -> Build structured extraction request -> Model call 1/2/3 -> Collect responses -> Parse each response into JSON -> decision `At least 2 valid responses?`. Yes -> Pass valid outputs to voting stage -> End. No -> decision `Retry count below limit?`; Yes loops back to calls; No -> Ask user to retake clearer photo -> End.

**Figure B.9, sequence (p. 65; captioned Extract Prescription Data, but its visible content is voting):** lifelines `logic : AppLogic`, `voter : VotingEngine`. `vote(validOutputs)` -> `alignMedicinesByNameSimilarity(outputs)`; loop `[[for each medicine]]`, nested loop `[[for each field: name, dosage, frequency, duration]]`; `compareFieldValues(outputs, field)`. Alternatives: `[[all outputs agree]]` -> `accept(value, confidence HIGH)`; `[[majority value exists]]` -> `accept(majorityValue, flag reviewNeeded)`; `[[no majority value]]` -> `markLowConfidence(field, value empty)`. Then `mergeToStructuredPrescription()`, `attachConfidenceFlags()`, return `mergedPrescription(confidenceFlags)`, `startSafetyPass(mergedPrescription)`.

**Figure B.10, state machine (p. 66):** Initial -> `WaitingForImage` (`Upload prescription` loops) -> `ImageReceived` (`Validate image`) -> `Preprocessing` (`Prepare image`) -> `RunningModel`. `First run` -> `Prediction1` -> `Second run` -> `Prediction2` -> `Third run` -> `Prediction3` -> `ComparePredictions` (`Compare results`) -> `EstimateConfidence` (`Calculate agreement`). `Confidence acceptable` -> `DataExtracted` (`Show extracted data`); `Confidence low` -> `NeedsUserReview` (`Flag uncertain fields`); both proceed to `WaitingForConfirmation` -> final (`Continue to review and confirm`). `Invalid image` from preprocessing -> `Error`; `Model processing failed` from running -> `Error`; `Retry` returns to `WaitingForImage`.

### F4 Self-consistency voting — PDF pp. 67-69 (`page-067.png` to `page-069.png`)

**Figure B.11, use case (p. 67):** actor `Patient`; `Vote on Extraction Runs`; included `Majority-Vote Quantity, Frequency and Food`; included `Group Medicines by Brand Name`; `View Confidence Flags` is included; `Flag Low-Confidence Medicine` extends the voting use case.

**Figure B.12, activity (p. 68):** Start -> Receive 2 or 3 extraction outputs -> Align medicines across outputs by name similarity -> Take next medicine -> Take next field: name, dosage, frequency, duration -> decision `All outputs agree?`; Yes -> Accept value, confidence HIGH. No -> decision `Majority value exists?`; Yes -> Accept majority value, flag for user review. No -> Mark field LOW-CONFIDENCE, value empty. Iterate more fields and more medicines -> Merge into single structured prescription -> Attach confidence flags to each field -> Send to medical safety pass -> End.

**Figure B.13, sequence (p. 69; captioned voting, but its visible content is safety checking):** lifelines `ui : PWA UI`, `logic : AppLogic`, `db : IndexedDB`, `reasoner : ReasoningModel`. `getMedicineReferenceList()` -> `referenceList`; loop `[[up to 2 attempts until valid response]]`; `checkSafety(prescription, referenceList)` -> `safetyReport`. `alt [[valid report received]]`: `parseReport(safetyReport)` and optional `addWarning(duplicateIngredient)` for `[[duplicate active ingredients found]]`, optional `addWarning(dosage)` for `[[implausible dosage found]]`, optional `addWarning(interaction, severity)` for `[[known unsafe combination found]]`. `alt [[no valid report]]` -> `addWarning(safetyCheckUnavailable)`. Then `showReview(prescription, warnings)`.

### F5 Medical safety check — PDF pp. 70-72 (`page-070.png` to `page-072.png`)

**Figure B.14, use case (p. 70):** actor `Patient`; `View Safety Warnings`; included `Check Implausible Doses`, `Check Drug Interactions`, and `Check Duplicate Active Ingredients`; `Highlight Danger-Level Warning` extends `View Safety Warnings`; external actor `AI Model Service (Gemini/Qwen)` is drawn.

**Figure B.15, activity (p. 71):** Start -> Receive merged structured prescription -> Load medicine reference list with active ingredients -> Send prescription and reference list to reasoning model -> decision `Valid response received?`.

- Yes -> decision `Duplicate active ingredients?`; Yes -> Add duplicate-ingredient warning; No -> continue. Then decision `Implausible dosage?`; Yes -> Add dosage warning; No -> continue. Then decision `Known unsafe combination?`; Yes -> Add interaction warning with severity; No -> continue. Join -> Attach all warnings to prescription -> Send to Review and Confirm screen -> End.
- No -> decision `Retry once?`; Yes -> loop to send request; No -> Attach warning: safety check unavailable -> Attach all warnings to prescription -> Review and Confirm screen -> End.

**Figure B.16, sequence (p. 72; captioned safety, but its visible content is review/confirmation):** lifelines `user : User`, `ui : PWA UI`, `speech : WebSpeechAPI`, `logic : AppLogic`, `db : IndexedDB`. `displayReview(prescription, warnings)`; `renderUrduRTL(highlight low-confidence, warnings)`; `speak(schedule and warnings)` -> `speechEnded`. Loop `[[until user confirms or rejects]]`, `chooseAction(edit, confirm, reject)`. `[[edit]]`: `correctField(field, value) by voice or tap` -> `updateField(field, value)` -> `updatedSchedule`. `[[confirm]]`: `confirmSchedule(prescription)`; if `[[unresolved low-confidence fields remain]]`, return `refused(unresolvedFields)` and `highlightFieldsToFix()`; if `[[all fields resolved]]`, `put(confirmedPrescription)` -> `saved` -> `startAlarmCreation(prescription)` -> `confirmed` -> `showConfirmation()`. `[[reject]]`: `discard(prescription)` -> `discarded` -> `navigateTo(captureScreen)`.

### F6 Review and confirm schedule — PDF pp. 73-76 (`page-073.png` to `page-076.png`)

**Figure B.17, use case (p. 73):** actor `Patient`; `Review and Confirm Schedule`; extended: `Retake Photo`, `Acknowledge Safety Warning`, `Edit Flagged Field`; included: `Create Medication Alarms`, `Review Extracted Schedule`.

**Figure B.18, activity (p. 74):** Start -> Display extracted schedule in Urdu RTL -> Highlight low-confidence fields -> Show safety warnings -> Read schedule and warnings aloud via TTS -> decision `Low-confidence fields unresolved?`. Yes -> User corrects fields by voice or tap -> Update schedule -> return to the resolution check. No -> decision `User decision?`: `Edit` -> User corrects fields -> Update schedule; `Reject` -> Discard extracted data -> Return to Capture screen; `Confirm` -> Save confirmed prescription in IndexedDB -> Proceed to alarm creation -> End.

**Figure B.19, sequence (p. 75; captioned review, but its visible content is alarm creation):** lifelines `user : User`, `ui : PWA UI`, `speech : WebSpeechAPI`, `logic : AppLogic`, `device : CameraAndNotifications`, `db : IndexedDB`. `getUserTimes()`; optional `[[wake, meal and sleep times not set]]`: `askTimes(wake, meals, sleep)` -> `promptByVoiceAndIcons()` -> `provideTimes()` -> `put(times)` -> `saved`. Loop `[[for each medicine in confirmed schedule]]`: `frequencyToDoseTimes(BD, TDS, QID)`, `adjustDoseTimes(times)`, `computeDateRange(duration)`, `offerBoxPhotoCapture(medicine)` -> `askAddBoxPhoto()`. Optional `[[user adds medicine box photo]]`: `choosePhoto()` -> `captureBoxPhoto()` -> `photo` -> `attachPhoto(medicine, photo)`. Then `scheduleNotifications(doseTimes, dateRange)` -> `scheduled`; `put(alarmRecord)` -> `saved`; `alarmsCreated()` -> `speak(urduConfirmation)` -> `speechEnded` -> `showAlarmsCreated()`.

**Figure B.20, state machine (p. 76):** Initial -> `ScheduleGenerated` (`Show medicine details`) -> `DisplaySchedule` (`Review dosage and timing`) -> `UserReviewing` -> decision `Changes required?`. Yes -> `EditSchedule`; `Correct details` and `Save edits` lead to a validity decision. No changes required also leads to that decision. `Invalid or incomplete details` -> `DisplayValidationError` -> `Review again` -> `UserReviewing`; `Details valid` -> `AwaitingConfirmation` -> `User confirms` -> `ScheduleConfirmed` -> final.

### F7 Create medication alarms — PDF pp. 77-80 (`page-077.png` to `page-080.png`)

**Figure B.21, use case (p. 77):** actor `Patient`; `Create Medication Alarms`; `Add Alarm Manually` extends it; it includes `Save Alarms on Device`, `Save Alarm Photo on Device`, and `Build Alarms from Schedule`.

**Figure B.22, activity (p. 78):** Start -> Receive confirmed schedule -> Take next medicine -> Convert frequency to dose times (examples `BD, TDS, QID`) -> Ask user wake, meal and sleep times if not set -> Adjust dose times accordingly -> decision `User wants to add medicine box photo?`.

- Yes -> Capture box photo with camera -> Save photo linked to medicine.
- No -> Use default medicine icon.

Then Compute start and end dates from duration -> Register alarms and notifications -> Store alarm records in IndexedDB -> decision `More medicines?`; Yes loops to next medicine; No -> Urdu voice confirmation: alarms created -> End.

**Figure B.23, sequence (p. 79; captioned alarm creation, but its visible content is alarm ringing):** lifelines `user : User`, `ui : PWA UI`, `speech : WebSpeechAPI`, `logic : AppLogic`, `db : IndexedDB`, `device : NotificationsAndTimer` (rightmost label clipped at image edge after `NotificationsAndTimer`). `onScheduledTime(alarmId)` -> `get(alarmId)` -> `alarmRecord(photo, medicine, dose)` -> `showAlarm(boxPhoto, medicineName, doseIcons)`; `playAlarmSound()`, `displayAlarmScreen()`. `alt [[Urdu TTS available]]`: `speak(urduAnnouncement)` -> `speechEnded`; `alt [[Urdu TTS unavailable]]`: `showChimeAndLargeIcons()`. `alt [[user taps Taken]]`: `tapTaken()` -> `doseTaken(alarmId)` -> `put(doseLog, taken)` -> `saved`. `[[user taps Snooze]]`: `tapSnooze()` -> `snooze(alarmId)` -> `wait(10 minutes)`. `[[no response within timeout]]`: `incrementRepeatCount()`; optional `[[repeat count reached 3 without response]]`: `put(doseLog, missed)` -> `saved` -> `stopAlarm()`.

**Figure B.24, state machine (p. 80; captioned alarm creation, contains alarm-ring lifecycle):** Initial -> `WaitingForSchedule` (`Confirmed schedule received`) -> `ScheduleReceived` (`Generate alarm entries`) -> `CreatingAlarms` -> decision `Creation successful?`. Success -> `AlarmsCreated` (`Wait for scheduled time`) -> `WaitingForAlarmTime`; failure -> `CreationFailed` (`Retry`) loops to `CreatingAlarms`. From `WaitingForAlarmTime`, `Alarm time reached` -> `AlarmRinging` (`Play Urdu voice reminder`) -> `UrduAnnouncement` -> decision. `Reminder continues or is snoozed` returns to waiting for alarm time; `User acknowledges` -> `AlarmCompleted`; `Wait for next alarm` loops to waiting; `No more active alarms` -> final.

### F8 Alarm ring and Urdu voice — PDF pp. 81-83 (`page-081.png` to `page-083.png`)

**Figure B.25, use case (p. 81):** actor `Patient`; `Receive Medication Alarm`; extended: `Show Browser Notification`, `Mark Dose as Taken`, `Snooze Alarm`; included: `Speak Urdu Announcement`, `Show Ring Screen with Medicine Photo`.

**Figure B.26, activity (p. 82):** Start -> Scheduled dose time reached -> Trigger notification and alarm sound -> Display medicine box photo, name and dose icons -> decision `Urdu TTS available?`. Yes -> Speak Urdu announcement of medicine to take; No -> Play chime only and show large icons. Then decision `User response within timeout?`: `Snooze` -> Wait 10 minutes -> return to alarm loop; `Taken` -> Log dose as taken -> Stop alarm -> End; `No response` -> decision `Repeat count reached 3?`; Yes -> Log dose as missed -> Stop alarm -> End; No -> loop.

**Figure B.27, sequence (p. 83; captioned alarm ring, but its visible content is medicine-box verification):** lifelines `user : User`, `ui : PWA UI`, `speech : WebSpeechAPI`, `logic : AppLogic`, `model : CustomModel`, `db : IndexedDB`. `tapVerifyBox()` -> `openCamera()` -> `scanBox()` -> `verifyBox(image)` -> `extractBoxInfo(image)` -> `boxInfo(name, strength, expiry)`. `alt [[text unreadable]]`: `unreadable` -> `speak(urduRescanPrompt)` -> `speechEnded` -> `showRescanIcon()`. `alt [[text readable]]`: `getSavedPrescriptions()` -> `prescriptionList` -> `matchMedicine(boxInfo, prescriptionList)`. Alternatives `[[no matching medicine]]` -> `setMatch(notPrescription)`; `[[strength mismatch]]` -> `setMatch(strengthMismatch)`; `[[match ok]]` -> `setMatch(ok)`. Then `checkExpiry(expiryDate)`; alternatives `[[expired]]` -> `setExpiry(expired)`, `[[expires within 30 days]]` -> `setExpiry(expiringSoon)`, `[[valid]]` -> `setExpiry(valid)`. `put(verificationResult)` -> `saved` -> `verificationResult(match, expiry)` -> `speak(urduResult)` -> `speechEnded` -> `showResultIcons(danger, caution, ok)`.

The sequence-diagram caption/content shift is visible in the specified set: PDF pp. 62, 65, 69, 72, 75, 79, and 83 carry content for a different function than their captions imply. The adjacent activity diagrams/state machine supply the authoritative behavior for those conflicts.

## Wireframes FYP-W01 to FYP-W08

Urdu wording is transcribed from visible text. The wireframe's tiny secondary copy is not consistently legible at the provided raster size; unresolved tokens are explicitly marked `[UNREADABLE]`, not reconstructed from other documents.

### FYP-W01 — Home, PDF p. 96 (`page-096.png`, left handset)

Visible Urdu:

- Brand: `ریبر صحت` [the exact logo spelling/diacritics are small: `[UNREADABLE]`].
- Greeting: `السلام علیکم!`
- Greeting copy: `اپنی ادویات کا شیڈول آسانی سے منظم کریں۔`
- Action tiles: `دوائی کے الارم`; `نسخہ اسکین کریں`; `صحت سے پوچھیں`; `محفوظ نسخے`.
- Schedule section heading: `آج کی والی ادویات` [small; exact wording uncertain: `[UNREADABLE]`].
- Example entry: `دوائی کا نام`; `تفصیل`; `AM 08:00`.
- Notice: `دوائی استعمال کرنے سے پہلے نسخے کی تصدیق کریں۔`
- Bottom navigation, left-to-right as drawn: `پروفائل`, `الارم`, `نسخے`, `ہوم`; therefore right-to-left order: **Home, Prescriptions, Alarms, Profile**.

Other tiny labels/clock/status-bar text are not app copy or are too small: `[UNREADABLE]`.

### FYP-W02 — Scan prescription, PDF p. 96 (`page-096.png`, right handset)

Visible Urdu:

- `نسخہ اسکین کریں`
- `اپنی نسخے کی تصویر لیں`
- Instruction: `نسخے کو فریم کے اندر رکھیں اور واضح تصویر بنائیں`
- Camera action: `کیمرہ کھولیں`
- Gallery action: `گیلری سے تصویر منتخب کریں`
- Warning: `تمام ادویات کے نام اور خوراک واضح نظر آنے چاہئیں`
- Bottom navigation: `پروفائل`, `الارم`, `نسخے`, `ہوم` (left-to-right as drawn).

The tiny helper under the camera icon is `[UNREADABLE]`.

### FYP-W03 — Prescription details, PDF p. 43 (`page-043.png`)

Visible Urdu:

- Title: `نسخے کی تفصیلات`
- Card action/title: `نسخے سے حاصل کردہ معلومات`; subtitle `براہ کرم معلومات کی تصدیق کریں`
- Image panel: `نسخہ اسکین کیا گیا`; button `نسخہ دیکھیں`; image placeholder label `IMG` (shown in source wireframe, not approved for product copy).
- Section `ادویات کی تفصیلات`; action `ترمیم کریں`.
- Field labels: `دوائی کا نام`, `خوراک`, `استعمال کی تعداد`, `کھانے`, `وقت`, `دورانیہ`.
- Example/helper strings visible in fields: `دوائی کا نام درج کریں`; `مثلاً 1 گولی`; `مثلاً دن میں 2 بار`; `مثلاً کھانے سے پہلے`; `وقت منتخب کریں`; `مثلاً 5 دن`. Very small field text: `[UNREADABLE]`.
- Notice: `اگر کوئی معلومات غلط یا نامکمل ہوں تو آگے بڑھنے سے پہلے انہیں درست کریں۔`
- Buttons: `معلومات کی تصدیق کریں`; `دوبارہ اسکین کریں`.
- Bottom navigation: `پروفائل`, `الارم`, `نسخے`, `ہوم` (left-to-right as drawn).

### FYP-W04 — Safety check, PDF p. 97 (`page-097.png`, left handset)

Visible Urdu:

- Title: `ادویات کی حفاظتی جانچ`
- Status heading: `حفاظتی جائزہ`; subtitle `نسخے کی معلومات کا حفاظتی جائزہ لیا جا رہا ہے۔`
- Card: `جانچ کی صورتحال`; status `جاری ہے`; secondary line `خودکار تشخیصی تجزیہ`.
- Check list heading: `جانچ کے نکات`; rows `نسخے کی معلومات`, `خوراک اور اوقات`, `ممکنہ حفاظتی مسائل`; each visibly marked `جانچ درکار`.
- Disclaimer: `یہ جانچ طبی مشورے کا متبادل نہیں۔ دوا استعمال کرنے سے پہلے نسخے کی تصدیق کریں۔`
- Buttons: `جانچ دوبارہ کریں`; `واپس جائیں`.
- Bottom navigation: `ہوم`, `نسخے`, `الارم`, `پروفائل` (left-to-right as drawn).

### FYP-W05 — Medicine schedule, PDF p. 97 (`page-097.png`, right handset)

Visible Urdu:

- Title: `ادویات کا شیڈول`
- `اپنا شیڈول چیک کریں`; supporting line `الارم بنانے سے پہلے ادویات کی تفصیلات اور اوقات کی تصدیق کریں۔`
- Section `ادویات کی تفصیلات`; item counter `01/01`; action `ترمیم کریں`.
- Labels `دوائی کا نام`, `خوراک`, `استعمال کی تعداد`, `کھانے`, `کھانے سے پہلے کا وقت`, `دورانیہ`; field hints include `دوائی کا نام`, `خوراک درج کریں`, `دن میں ... بار`, `وقت منتخب کریں`, and `دن کی تعداد`. Tiny/incomplete field text: `[UNREADABLE]`.
- Section `روزانہ کا شیڈول`; count `3 اوقات`.
- The three schedule slots: **`صبح`, `دوپہر`, `رات`**; each has `وقت منتخب کریں`.
- Toggle row: `دوائی کے الارم فعال کریں`; subtitle `الارم بنانے سے پہلے تمام اوقات کی تصدیق کریں`.
- Buttons: `شیڈول کی تصدیق کریں`; `واپس ترمیم کریں`.
- Bottom navigation: `ہوم`, `نسخے`, `الارم`, `پروفائل` (left-to-right as drawn).

### FYP-W06 — Medicine alarms, PDF p. 98 (`page-098.png`, left handset)

Visible Urdu:

- Title: `دوائی کے الارم`
- Count/status chips: `0 الارم | 0 آج کے الارم` (the first digit is shown as zero); section heading `میرے ادویات کے الارم`; supporting line `اپنے تصدیق شدہ الارم کی یاد دہانی کے اوقات دیکھیں۔`
- Section `آنے والے الارم`; example count `2 باقی`.
- Example rows: `دوائی کا نام`; `روزانہ`; `وقت مقرر نہیں`; action `ترمیم`; enabled/disabled toggle controls.
- Action `نیا الارم شامل کریں`.
- Empty state: `آپ کے محفوظ کردہ الارم یہاں نظر آئیں گے` followed by a very small bracketed line `[UNREADABLE]`.
- Notice: `یاد دہانی کے لیے اپنے فون کی نوٹیفکیشن اجازتیں فعال رکھیں۔`
- Bottom navigation: `پروفائل`, `الارم`, `نسخے`, `ہوم` (left-to-right as drawn).

### FYP-W07 — Saved prescriptions, PDF p. 98 (`page-098.png`, right handset)

Visible Urdu:

- Title: `محفوظ نسخے`
- Section `میرے محفوظ نسخے`; supporting line `اپنے اسکین کیے گئے نسخے یہاں دیکھیں۔`
- Search field: `نسخے تلاش کریں`.
- Section `محفوظ کردہ ریکارڈ`; count `2 ریکارڈ`.
- Example entries `نسخہ نمبر 001`, `نسخہ نمبر 002`; status chip `محفوظ شدہ`; date line `تاریخ دستیاب نہیں`.
- Actions `حذف کریں` and `تفصیلات دیکھیں`.
- Main action `نیا نسخہ اسکین کریں`.
- Empty state `آپ کے محفوظ نسخے یہاں نظر آئیں گے` plus tiny `[UNREADABLE]`.
- Notice `اپنے ریکارڈ کو محفوظ رکھیں اور صرف ضرورت کے وقت شیئر کریں۔`
- Bottom navigation: `پروفائل`, `الارم`, `نسخے`, `ہوم` (left-to-right as drawn).

### FYP-W08 — Ask about health, PDF p. 99 (`page-099.png`)

Visible Urdu:

- Title: `صحت سے پوچھیں`
- Section `آپ کی صحت کا معاون`; supporting line `ادویات کے بارے میں اپنے سوالات پوچھیں یا آواز یا پیغام استعمال کریں۔`
- Status tags `AI معاون`, `گفتگو پینل`.
- Example question: `السلام علیکم، کیا میں آج کی خوراک کی کمی پوری کر سکتا ہوں؟`
- Example answer: `معاف کیجئے، مجھے ابھی اس دوا کے بارے میں معلومات چاہیے۔`
- Audio control `جواب سنیں`; button `سنیں`.
- Microphone prompt `بولنے کے لیے دبائیں`; stop action `ریکارڈنگ روکیں`.
- Text field `اپنا سوال یہاں لکھیں`; send icon has no adjacent Urdu label in the drawing.
- Disclaimer: `یہ پیغام طبی مشورے کا متبادل نہیں۔`
- Bottom navigation: `پروفائل`, `الارم`, `نسخے`, `ہوم` (left-to-right as drawn).

## Direct answers requested

1. FYP-W05 daily slots: **صبح (morning), دوپہر (afternoon/noon), رات (night)**.
2. `ALARM_LOG.user_action`: **`taken`, `snoozed`, `missed`**.
3. FYP-W01 bottom navigation right-to-left: **Home, Prescriptions, Alarms, Profile**.
4. Figure 4.12 “Image clear enough?”: **No -> Urdu prompt to retake a clear photo and loop back; Yes -> begin the three-run extraction**. “Medical safety pass” is not a decision in the drawing; it is a process box reading **“Medical safety pass: duplicate ingredients, implausible dosage, unsafe combinations (reference list)”**. No pass/fail branch or threshold is drawn.
