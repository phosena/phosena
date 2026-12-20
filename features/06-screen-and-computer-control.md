# Seeing the screen and controlling the computer

Ask before turning any of these on. Each needs the screen sensor switch (`docs/03-safety.md` section 4).

## Ask about the screen
- **What:** "what's this error?", "summarise what's on my screen".
- **Build:** capture the active window or the screen (mss, or DXcam on Windows for speed); OCR (Windows.Media.Ocr, PaddleOCR or Tesseract) for text; a vision model for pictures (tier 3+). Send the text and, if needed, the image to the model.
- **Safety:** private windows excluded; the image is kept in memory only.
- **Done when:** an error dialog is read and explained correctly.

## Screen watch: "tell me when..."
- **What:** "tell me when the download finishes", "tell me when the render reaches 100%", "call my phone when the build fails".
- **Build:** watch one window: OCR every few seconds, only when pixels changed; the fast model checks the condition on the new text; alert by toast, sound or the phone. Stop after it fires, or on "stop watching".
- **Done when:** a test window that changes to "Done" triggers one alert within 10 s.

## Operator: work the apps for the person
- **What:** "open Notepad and write a shopping list", "rename these 20 files in Explorer", "fill this form from my notes".
- **Needs:** tier 2+ (tier 3 is smoother).
- **Build:**
  - The **deep model plans** the steps, the **fast model does each step** from the current state.
  - **Accessibility first:** read the window's UI tree (Windows UI Automation with pywinauto; macOS Accessibility; Linux AT-SPI) and act on named controls. **Keyboard shortcuts before mouse clicks.**
  - After every step, compare before and after ("what changed?"), and stop if nothing did.
  - Show the plan and a pointer on the current step; Esc stops at once.
  - No blind select-all-and-delete; open a fresh document or tab instead of typing into an existing one.
- **Safety:** each step's risk is checked by the gate; sending, buying, deleting and posting always ask; a step limit (for example 30).
- **Done when:** three tasks across two apps finish correctly, and Esc stops mid-task.

## Missions across several apps
- **What:** one bigger goal across apps, in stages with check-ins: "collect the prices from these three tabs into a sheet, then draft a mail with the table".
- **Build:** the deep model splits the goal into stages; the operator runs each; after each stage the person sees the result and says continue, change or stop.
- **Done when:** a 3-stage mission finishes with the person's OK at each stage.

## Vision-based control (optional)
- **What:** controls apps that have no accessibility tree (games, canvas apps, remote desktops) by looking at the screen as a picture.
- **Needs:** tier 3+.
- **Build:** screenshot, a vision model finds the target, then click or type at the coordinates; verify with a new screenshot. Freefall (https://github.com/walidboulanouar/freefall, MIT) is an open-source agent that does this with local models; run it as an optional add-on, dry run (plan only) by default, live only after a yes in its own window.
- **Done when:** a dry run shows a sensible plan for "open the Start menu and search for Notepad"; a live run does it after the person's yes.

## Teach by showing
- **What:** the person does a task once while the AI watches; from then on "<name>, do the weekly report thing" repeats it.
- **Build:** record UI events (which control, what was typed, keyboard shortcuts) through accessibility, not raw coordinates; save as named steps with the parts that change marked as inputs; replay through the operator with checks after each step.
- **Done when:** a recorded 5-step task in a calculator or text app replays correctly with a different input.

## Instant mini apps
- **What:** for a quick task the AI builds a tiny one-off interface: a slider for a timer, a choice between three options, a small form.
- **Build:** the model returns a small JSON description (fields, buttons, ranges); the app renders it from a fixed set of safe components (no model-written script runs).
- **Done when:** "set a study timer" shows a slider and a start button that work.

## Full-screen and game mode
- **What:** when a game or a full-screen app is in front, the AI gets out of the way.
- **Build:** detect a full-screen foreground window (excluding the AI's own); unload the models, pause the camera, the wake word and background jobs; resume after. A manual switch too.
- **Done when:** starting a full-screen app frees the graphics memory within 5 s, and closing it brings everything back.
