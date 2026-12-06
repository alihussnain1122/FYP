# Phase 3 real-device alarm checklist

Run this checklist on a deployed HTTPS build before release. Browser emulation and unit tests do not establish alarm delivery guarantees on physical devices.

## Android Chrome

- [ ] Open the HTTPS app in Chrome and install it from the browser prompt.
- [ ] Confirm the installed PWA opens in standalone display and renders Urdu right-to-left.
- [ ] Confirm a prescription, reviewed schedule, alarm, and optional box photo remain on the device; inspect network requests to verify local-only actions make no upload.
- [ ] Create an alarm from a confirmed schedule; deny notification permission first and verify the limitation is visible, then grant permission and verify the reminder updates.
- [ ] Set an alarm a few minutes ahead; keep the app open, lock and unlock the screen, and check the spoken reminder, chime fallback, Taken action, and local notification.
- [ ] Snooze an active alarm and verify it becomes eligible to ring again after 10 minutes; use the test build's fake-clock tests for the three unanswered repeats and missed log rather than waiting through all intervals on-device.
- [ ] Background the PWA, switch away, and reopen it after an alarm time. Verify due alarms are reconciled on resume and overdue notifications are not represented as guaranteed delivery.
- [ ] Disable notifications and repeat; verify the in-app reminder continues while open and the UI does not claim closed-app reliability.
- [ ] Verify the displayed name, dose, Taken/Snooze controls, Urdu speech, audio fallback notice, and accessible focus order.
- [ ] Delete a saved prescription and confirm its linked alarms/photos are removed while the append-only dose history remains retained locally.

## iPhone Safari

- [ ] Open the HTTPS app in Safari, use Share > Add to Home Screen, then launch the installed web app.
- [ ] Check the language, direction, safe-area layout, and alarm controls in both the Safari tab and installed web app.
- [ ] Verify whether notification permission and service-worker notifications are available in the installed app on this iOS version; record unsupported behavior rather than assuming it.
- [ ] Set an alarm a few minutes ahead with the app open, backgrounded, and screen locked. Record delivery and audio behavior separately for each state.
- [ ] Reopen the app after an alarm time and verify absolute-time reconciliation, snooze state, and the visible Taken/Snooze actions.
- [ ] Test Urdu speech availability. If unavailable, verify the app uses `/api/translit` only when a configured provider returns Roman Urdu; otherwise it attempts a chime and clearly reports unavailable audio.
- [ ] Verify Screen Wake Lock behavior if exposed by this iOS version; lack of support must not block using the alarm screen.
- [ ] Delete a saved prescription and confirm linked alarms/photos are removed and retained dose history is disclosed.

For both platforms, use test-only synthetic records, record the device model, OS/browser versions, installation mode, permission state, and observed delivery times. Do not use real patient information.

## Playwright project-specific skips

The four-project E2E matrix has nine intentional skips:

- The component-gallery screenshot test runs once in Chromium desktop; it skips Chromium mobile and both WebKit projects to avoid duplicate screenshot output.
- The Android browser-prompt test runs only in Chromium mobile; it skips Chromium desktop and both WebKit projects because the prompt is Android/Chromium-specific.
- The iOS Add to Home Screen guide test runs only in WebKit mobile; it skips Chromium desktop/mobile and WebKit desktop because it is iPhone Safari-specific.

The installability/service-worker/offline test and the Urdu/RTL language-direction test run in all four projects, including WebKit desktop and mobile.
