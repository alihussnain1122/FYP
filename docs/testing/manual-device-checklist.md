# Manual device checklist

Status: to be executed by the team on physical devices.

## iPhone Safari / VoiceOver

- [ ] Open https://rehbarsehat.vercel.app/ in Safari and add it to the Home Screen.
- [ ] Confirm `/sw.js` registers at scope `/`, activates, and controls navigation.
- [ ] Confirm the app shell remains available when network access is disabled.
- [ ] Confirm the Urdu/English locale and RTL/LTR layout persist after reload.
- [ ] Confirm a confirmed alarm fires while open, backgrounded, resumed, and with the screen locked.
- [ ] Confirm the closed-app limitation and notification permission state.
- [ ] Confirm VoiceOver headings, focus, emergency banner, test alarm, and 200% text reflow.
- [ ] Confirm Urdu voice availability and Roman Urdu fallback; do not send device information to a server.

## Android Chrome / TalkBack

- [ ] Confirm `/sw.js` registration and scope.
- [ ] Confirm the app shell offline.
- [ ] Confirm confirmed alarm behavior open, backgrounded, locked, and resumed.
- [ ] Confirm notification permission, alarm sound, TalkBack, and 200% text reflow.
