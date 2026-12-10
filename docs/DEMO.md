# Demonstration script

## Preparation

- Use the mock provider and synthetic-only records.
- Confirm medical seed files remain pending and safety is labelled not checked.
- Keep the browser open for any alarm demonstration.
- If live camera, network, audio, or browser behavior is unreliable, show a recording of the same synthetic journey and identify it as a recording.

## Walkthrough

1. Show Urdu-first Home, navigation, and the language switch.
2. Capture or select the synthetic prescription and explicitly start extraction.
3. Review read-only details, enter edit mode, correct a field, open the dedicated Safety screen, and return to Review.
4. Explain the not-checked state; confirm only after the required acknowledgements.
5. Create a schedule and show its alarm in Alarms.
6. Verify a mock box using `box_valid`, `box_expired`, `box_expiring_soon`, `box_wrong_medicine`, `box_strength_mismatch`, or `unreadable`.
7. Ask a grounded question, then demonstrate the fixed fallback for an unrelated/new-medication request. Point out the disclaimer.
8. Show Profile's local Voice check and Alarm check. Demonstrate the ten-second test ring and note it creates no alarm or dose-log record.

## Limitations to state

This is a project demonstration, not medical advice. Seed data has not received clinical review. Mock scenarios are deterministic fixtures. Urdu voice behavior depends on the device. Exact-time alarms while the browser is fully closed are not guaranteed; do not present browser simulation as physical-device evidence.
