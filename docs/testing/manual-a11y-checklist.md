# Manual accessibility checklist

Status: to be executed by the team on physical devices. Automated axe checks are not a substitute.

Record device, OS, browser/app version, locale, direction, date, tester, outcome, and defect ID. Use synthetic data only.

## TalkBack (Android)

- [ ] Enable TalkBack and launch the installed PWA in Urdu RTL.
- [ ] Swipe through Home, Scan, Review, Safety, Schedule, Alarms, Prescriptions, Verify, Chat, and Profile; confirm names, roles, state, and logical order.
- [ ] Confirm extraction progress, warnings, safety status, and alarm changes are announced.
- [ ] Check emergency banner, dialogs, and test alarm announcement and focus return.
- [ ] Use keyboard/switch navigation; confirm visible focus and no trapped focus.
- [ ] Repeat key flows in English LTR, including language change and persisted reload.
- [ ] Increase text/display scaling to 200%; confirm no clipping, overlap, hidden actions, or horizontal scrolling.
- [ ] Enable reduced motion; confirm nonessential animation stops without hiding state changes.
- [ ] Check touch targets, contrast, zoom, and orientation.

## VoiceOver (iOS)

- [ ] Enable VoiceOver in Safari and standalone mode, Urdu RTL.
- [ ] Verify headings, controls, selected navigation tab, form values, errors, and recovery actions are announced.
- [ ] Verify live status for extraction, warnings, and alarms.
- [ ] Test camera/microphone denial and speech recognition/synthesis unavailability; confirm visible text and typed/recovery paths.
- [ ] Repeat Home, Review, Safety, Alarms, Verify, Chat, and Profile in English LTR.
- [ ] Set text size to 200%; confirm reflow, no clipped controls, and no horizontal overflow.
- [ ] Enable Reduce Motion and verify transitions respect the preference.
- [ ] Confirm focus returns predictably after dialogs and test-ring dismissal.

Attach only synthetic-data screenshots or recordings. Triage critical and serious findings as release blockers.
