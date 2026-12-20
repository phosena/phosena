# Camera, gestures and presence

All of these need a webcam and the camera switch on. Run the camera in its own worker process (`docs/02-architecture.md` section 1). One camera feed can serve several features: one worker publishes landmarks, and features subscribe.

## Hand gesture control
- **What:** control the computer with hands in the air: point to move the pointer, pinch to click, pinch and move to drag or scroll, an open palm to stop.
- **Needs:** tier 2+ (MediaPipe runs on the CPU).
- **Build:**
  - MediaPipe Hand Landmarker (https://github.com/google-ai-edge/mediapipe) at 30 fps or more.
  - Map the index fingertip from a smaller "active box" in the camera view to the whole screen, so small hand moves cover it.
  - **Smooth with a One Euro filter**: steady when still, quick when moving. This makes it feel smooth instead of shaky.
  - Pinch = thumb tip to index tip distance under a threshold, with **hysteresis** (a different threshold to release) so it doesn't flicker.
  - Move the pointer with the system API (pyautogui, or SendInput on Windows).
  - Show a small on-screen cursor ring for feedback.
- **Done when:** the person can open an app, scroll a page and drag a window by hand; with the hand still, the pointer doesn't drift.

## Eye gaze control
- **What:** look at something to point at it; "open that", "close this", reading mode that scrolls as the person reads.
- **Build:** MediaPipe Face Landmarker iris points; calibrate with 9 to 13 dots; map gaze to the screen with a small regression; smooth heavily; select with a voice command or a dwell time. Accuracy is rough (a region, not a pixel), so use it for big targets.
- **Done when:** after calibration, looking at one of four screen quarters is detected right 9 of 10 times.

## "What's this?"
- **What:** hold something up to the camera and ask.
- **Build:** grab a frame, then a vision model (tier 3+) or a tiny on-device model (tier 1 to 2); for text, OCR. Answer short.
- **Done when:** 5 everyday objects are named correctly.

## Full-screen holographic mode (optional)
- **What:** a full-screen, dark "cockpit" view: the orb, live system stats, the clock, recent alerts, controlled by voice and hands.
- **Build:** a separate full-screen page; panels fed from `/api/status` and the event stream; hand and voice control; a clear exit (Esc or "exit").
- **Done when:** it opens, shows live data, and closes by voice and by Esc.

## Spatial desktop (optional)
- **What:** the person's open windows shown as cards they can move, group and bring forward with their hands.
- **Build:** list windows with thumbnails (the system window API); show them in the full-screen view; pinch-drag a card; "open" brings that window forward.
- **Done when:** three windows are shown as cards, and pinching one brings it to the front.

## Privacy screen
- **What:** when a second face appears behind the person, the screen blurs or dims until they look away.
- **Build:** count faces from the shared camera worker; if a second face is there for over 1 s, show a blur overlay (an always-on-top window); remove it when only one face remains.
- **Safety:** frames never leave memory.
- **Done when:** a second person stepping into view blurs the screen within 1.5 s.

## Room presence
- **What:** knows whether the person is at the desk, in the room, or away, from signals it already has (camera if on, keyboard and mouse activity, the phone's Wi-Fi connection), with no new sensors.
- **Build:** a small state machine (at desk / nearby / away) from those signals; publishes `presence.changed`. Other features use it (send answers to the phone when away, arm guard mode).
- **Done when:** walking away for 2 minutes changes the state to away, and sitting down brings it back.

## Fun camera effects (optional)
- **What:** creative effects on the person's own camera image: a living colour-ASCII portrait, a "see-through" cloak effect using a background plate.
- **Build:** ASCII: sample the frame into a grid, map brightness to characters and keep the colour. Cloak: capture an empty background, segment the person or a coloured cloth (MediaPipe segmentation), and draw the background through it.
- **Safety:** only on the person's own image (`docs/03-safety.md` section 6).
- **Done when:** both effects run at 20+ fps on this machine.

## 3D capture (optional)
- **What:** walk around an object with the phone video, get a 3D model to spin around.
- **Needs:** tier 3+, a large download (ask first).
- **Build:** split the video into frames; COLMAP for camera poses; Gaussian splatting (gsplat) or photogrammetry; a three.js viewer.
- **Done when:** a 30-second walk-around gives a viewable 3D model.
