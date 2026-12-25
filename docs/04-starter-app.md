# The app page and the orb

The page is finished and lives in `starter-app/`: plain HTML, CSS and JavaScript, no build step, nothing loaded from the internet. It carries the person's name for their AI and their colour, and its orb is glass that is cut from that name, so every AI looks different. The agent builds the server behind it, opens it in a window and keeps it fast. `starter-app/API.md` says what the server must answer.

## 1. What is already there

| Part | Contents |
|---|---|
| **Home** | the orb in the middle, a greeting, the message box, three things to try that match their goals. At the first start also the self-check's warnings in plain words |
| **Chat** | streamed answers, a line that says what the AI is doing, sources, "More detail" and "Copy", Fast or Deep, Stop, earlier chats at the side. The orb flies to the side and goes on showing what the AI does |
| **Memory** | everything it remembers, with search, change and delete, and "Forget everything" behind a yes |
| **Activity** | the audit log in plain sentences: what, when, approved by whom |
| **Settings** | names, manner, length of answers, colour, light or dark, the orb and its movement, a switch per feature and per sensor, and groups of your own (budget, backup, quiet hours) |
| **Yes/no card** | for every `outward` and `destructive` action: what, to whom, the full text. Cancel has the focus, and no answer means no |
| **A light** | "Microphone is on" beside the name for as long as a sensor is in use |
| **Not running** | when the server is gone, the page says how to start it and wakes up by itself |

Everything works with the keyboard alone (Enter sends, Shift+Enter adds a line, Esc stops the answer or closes the card, Ctrl+Shift+K stops everything, Ctrl+/ goes to the message box), in a narrow window, in light and dark, and with reduced motion. What a model, a file or a website says is only ever shown as plain text, never as HTML or a link.

Attaching files and maths rendering come with their features. Until then the system prompt says "plain text, no LaTeX".

## 2. Opening it

The core serves the page at `http://127.0.0.1:<port>`. Open it in an app-style window:
- Open the window as its own process, separate from the server (lesson 5 in `docs/02-architecture.md`), so closing one never takes the other down.
- Windows: `start "" msedge --app=http://127.0.0.1:<port>` (`start` finds Edge through App Paths; plain `msedge` is usually not on PATH). Fallbacks, in order: `%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe`, `%ProgramFiles%\Microsoft\Edge\Application\msedge.exe`, `%ProgramFiles%\Google\Chrome\Application\chrome.exe`, `%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe`, each with `--app=...`; last, the default browser.
- Linux: `chromium --app=...` or `google-chrome --app=...`, else `xdg-open`.
- macOS: `open -na "Google Chrome" --args --app=http://127.0.0.1:<port>` (or `"Microsoft Edge"`), else a plain tab with `open http://127.0.0.1:<port>`.
- Later, if they want a real desktop app with a tray icon: wrap the same page in Tauri (https://github.com/tauri-apps/tauri). The page doesn't change.

The window's icon is the person's own orb: the page makes it. For a shortcut on the desktop, use "Save picture" in Settings.

## 3. Changing it

Name, colour, light or dark, the orb's level and its movement are settings already. For anything more:
- Change what the person asks for and leave the rest. All colours and sizes stand at the top of `style.css`, and everything is worked out from the one accent colour.
- **Contrast:** text needs 4.5:1 against its background, calculated, not judged by eye. Many colours fail on white. `readable()` in `app.js` takes the accent and makes it darker or lighter until it passes; use `var(--accent-text)` for coloured text and `var(--on-accent)` for text on the colour.
- **Type:** the shipped font covers Western European languages; other letters switch to the system font by themselves. Another font goes into the folder with its licence, never from a website.
- **Keep:** text from outside stays text (`el(...)` and `textContent`, never `innerHTML`), a visible focus, a label on every button, no movement under reduced motion, and the routes in `API.md`.
- Use a framework only if the person or their plan needs one, and keep the same routes, so the server doesn't change.
- Afterwards run `check_api.py`, and look at both themes, a narrow window, and one full chat with the keyboard alone.

## 4. The orb

The orb shows what the AI is doing. The brain loop publishes `orb.state` on `/events` as it moves between the states; voice adds `listening` and `speaking`, and sends `voice.level` about 20 times a second:

| State | When | What you see |
|---|---|---|
| `idle` | waiting | the glass turns slowly around a quiet light |
| `listening` | microphone open | it opens a little and follows the person's voice |
| `thinking` | model working or tools running | the pieces work against each other, and the light is brighter |
| `speaking` | voice playing | it beats with the voice |
| `error` | something failed | a short warm flash, once, then back to idle with a message |

The levels are in `docs/01-hardware-tiers.md` section 5.

**What it does by itself**
- It draws nothing while its window is hidden, and slows to 15 pictures a second after a quiet minute.
- It goes one level down on battery, and one more when drawing takes over 20 ms for 3 seconds. The level in Settings is the wish, and these only lower it, never below 1.
- With "reduce motion" it stands still, and only its light changes between the states. Many people have that on without knowing (Windows "Animation effects" off). Settings says so, and Movement, "Always" lets it move.
- Without a usable graphics chip it shows a flat drawing of the same glass.

**What the server does**
- Send `orb.state` for every reply, and always end with `idle`.
- Send `power.battery` when the charger is plugged in or pulled out.
- Put `orb_level_max` into the settings (2 on tier 1, else 3).

**Budget:** at most about 4 ms of work per picture, at 60 pictures a second or more. Settings, "Test the orb" shows both numbers live, plays every state, and has a pretend loudness for when voice is off. Look at them with the model loaded and while it answers.

### Done when
- Every state can be played in "Test the orb" and looks different (standing still, a different brightness counts).
- A real message moves the orb to `thinking` and back to `idle`, also when the answer is stopped halfway or fails.
- The numbers stay inside the budget on this machine.
- Movement "Never" and a pulled charger both change what it draws.
- A new name or colour in Settings changes the orb without a reload.

## 5. Notifications
- The page shows normal alerts itself (`alert` on `/events`). System notifications (Windows toast, macOS notification) are for alerts when the window is closed. A sound only for urgent ones.
- Quiet hours are a setting. Urgent safety alerts (SOS, guard mode) ignore them only if the person allows it.
- A reminder's text never appears in a system notification. Show "Reminder" and the time.
