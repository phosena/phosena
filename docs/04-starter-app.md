# The starter app and the orb

A simple, clean starting point that belongs to the person: their AI's name, their colour, their layout choices. Keep it small and fast. They can grow it later.

## 1. What to build first

A local web page served by the core at `http://127.0.0.1:<port>`, opened in an app-style window:
- Open the window as its own process, separate from the server (lesson 5 in `docs/02-architecture.md`), so closing one never takes the other down.
- Windows: `start "" msedge --app=http://127.0.0.1:<port>` (`start` finds Edge through App Paths; plain `msedge` is usually not on PATH). Fallbacks, in order: `%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe`, `%ProgramFiles%\Microsoft\Edge\Application\msedge.exe`, `%ProgramFiles%\Google\Chrome\Application\chrome.exe`, `%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe`, each with `--app=...`; last, the default browser.
- Linux: `chromium --app=...` or `google-chrome --app=...`, else `xdg-open`.
- macOS: `open -na "Google Chrome" --args --app=http://127.0.0.1:<port>` (or `"Microsoft Edge"`), else a plain tab with `open http://127.0.0.1:<port>`.
- Later, if they want a real desktop app with a tray icon: wrap the same page in Tauri (https://github.com/tauri-apps/tauri). The page doesn't change.

Serve the app files with `Cache-Control: no-cache`, and reload settings when the event stream reconnects, so a restarted server never leaves an old page behind. Plain HTML, CSS and JavaScript are enough. Use a framework only if the person or their plan needs one. No external CDN at run time: ship every file locally, so it works offline.

## 2. Screens

| Screen | Contents |
|---|---|
| **Home** | the orb in the middle, the AI's name, one input line ("Ask <name>..."), a mic button if voice is on, the last few messages under it |
| **Chat** | the full conversation, streamed answers, a small live trace of tool steps, Fast / Deep switch, a new-chat button, chat history on the side. "Attach a file" and maths rendering come with their features; until maths rendering exists, the system prompt says "plain text, no LaTeX". |
| **Memory** | everything it remembers, searchable, each with a delete button. "Forget everything" with a confirmation. |
| **Settings** | name, what it calls the person, personality, reply length, colour, light/dark, orb level, every feature switch, sensor switches, the budget (graphics memory and RAM), data folder, backup |
| **Activity** | the audit log: every action, when, approved by whom |
| **Confirmation card** | the pop-up for `outward` and `destructive` actions: what, to whom, the full content, Allow / Cancel |
| **First run** | a welcome with their AI's name, the self-check's warn and FAIL lines in plain words (the ok lines behind "details"), and three example things to try that match their goals (read from the settings file, where stage 4 wrote them) |

## 3. Look

- **Their colour** is the one accent: the orb, the send button, focus rings, links. Everything else is neutral. Make light and dark themes from it; check contrast (text 4.5:1) by calculating it, not by eye. Many colours fail on white (deep orange `#E65100` is 3.8:1 on white, though 5.1:1 on a dark background passes): keep their exact colour for the orb and large fills, and use a darker shade of the same hue (light theme) or a lighter one (dark theme) for text, links and button labels until it passes. In code: mix the colour toward black in steps of 5% (light theme) or toward white (dark theme) and stop at the first shade that reaches 4.5:1 against that theme's background.
- **Type:** the system font stack (`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`) unless they want something else. Ship any other font locally, with its licence.
- **Layout:** one column that reads well at any width. Keyboard: Enter sends, Shift+Enter adds a line, Esc stops the reply (and speaking, if voice is on) or closes a card, Ctrl+Shift+K is the kill switch, a hotkey focuses the input.
- **Accessibility:** visible focus, labels on every button, `prefers-reduced-motion` respected, text size follows the system, everything usable without a mouse.
- **Name:** the window title, the greeting and the orb's label use the name they chose. The AI introduces itself with it.

## 4. The orb

The orb shows what the AI is doing. It has five states, driven by events from the core: the brain loop publishes `orb.state` on the `/events` stream as it moves between them (voice adds `listening` and `speaking`):

| State | When | What it does |
|---|---|---|
| `idle` | waiting | slow, quiet movement; low brightness |
| `listening` | mic open | reacts to the person's voice level (Web Audio `AnalyserNode` on the mic stream) |
| `thinking` | model working or tools running | faster inner motion, a steady sweep or swirl |
| `speaking` | voice playing | pulses with the output loudness (an analyser on the text-to-speech audio) |
| `error` | something failed | a short shift toward a warning colour, once, then back to idle with a message |

Change between states with a 250 to 400 ms ease (never a hard jump), so it feels alive but calm.

### Level 1: calm (CSS and SVG)
- A circle with a radial gradient in the accent colour and a soft glow (`box-shadow` or an SVG blur filter).
- `idle`: a slow scale between 0.98 and 1.02 over 4 to 6 s.
- `listening`: one ring whose size follows the mic level (set a CSS variable from JavaScript, about 30 times a second).
- `thinking`: a `conic-gradient` arc turning around the edge, 1.2 s per turn.
- `speaking`: the scale follows the output level.
- Cost: almost nothing. Works on any machine, and on battery.

### Level 2: normal (Canvas 2D)
- 300 to 800 dots spread over a sphere (Fibonacci sphere), rotated and projected to 2D. Dots further away are smaller and dimmer.
- Each state sets three values that ease over time: rotation speed, surface noise (how much the dots wander) and brightness. `listening` and `speaking` add the audio level to the noise.
- Draw at the screen's pixel ratio, capped at 2.

### Level 3: lively (WebGL)
- three.js (https://github.com/mrdoob/three.js) `Points` with a custom shader, 5,000 to 20,000 particles on a sphere. A noise function in the vertex shader displaces them; uniforms carry the state values and the audio level.
- Optional extras only if the budget holds: a soft additive glow, a slow colour drift within the accent's hue, a few orbiting trails while thinking.
- Never use full-screen post-processing on tier 3 laptops on battery.

### Performance rules (all levels)
- **Budget:** the orb's **draw time** (measured with `performance.now()` around the draw call) may average at most about 4 ms, and the page must keep up with the screen's refresh rate (60 fps or more).
- **Auto-downgrade:** if the average draw time stays above 20 ms for 3 seconds while the page is visible, drop one level and note it in settings. Use draw time, not the gap between frames: a hidden or throttled tab has long gaps and would downgrade for no reason. If on battery, drop one level (the core sends `power.battery` events, or use the Battery API where the browser has it).
- **Pause** drawing when the window is hidden (`document.visibilitychange`) or minimised, and slow to 15 fps when idle for over a minute.
- **Which level wins:** the Settings choice is the wanted level; reduce-motion, battery and the auto-downgrade can only lower it. Shown level = the lowest of them, unless the debug "ignore reduce-motion" switch is on.
- `prefers-reduced-motion: reduce` means level 1 with no movement: only the brightness changes between states. Many people have this on without knowing (Windows "Animation effects" off), so add an "ignore reduce-motion" switch to the debug menu for measuring, and say in Settings why the orb is still.
- With voice off there is no audio for `listening` and `speaking`; drive them from a test level in the debug menu.
- Settings offers only the levels the machine's tier allows (no level 3 below tier 3).
- The orb never blocks typing. Draw it in its own canvas, and keep the chat responsive while the model streams.

### Done when
- Each of the five states can be triggered from a debug menu and looks different (under reduce-motion, a different brightness counts).
- The frame time is shown in the debug menu and stays within budget on this machine.
- Reduce-motion and battery both change the level.
- The orb picks up the person's colour from settings without a reload.

## 5. Notifications
- In-app toasts for normal alerts. System notifications (Windows toast, macOS notification) for alerts when the window is closed. A sound only for urgent ones.
- Quiet hours in settings. Urgent safety alerts (SOS, guard mode) ignore quiet hours only if the person allows it.
- A reminder's text never appears in a system notification. Show "Reminder" and the time.
