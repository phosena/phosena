# Build a personal local AI: instructions for the coding agent

You are a coding agent (Claude Code, Codex, Antigravity, OpenCode, Gemini CLI, Cursor or similar). The person who opened this repo wants their **own** personal AI running on **their own computer**: their name for it, their goals, sized to their hardware. This file is your playbook. Follow it in order.

The repo is a blueprint: you write the code, fitted to this person and this machine. One part is ready-made: `starter-app/` holds the finished app page with its glass orb, so you build the server behind it, not another page.

## Ground rules (apply to every stage)

1. **Talk to the person in plain words.** Short questions, a few at a time, with choices. No jargon unless they use it.
2. **Keep the state in a file.** Create `BUILD_STATE.md` in the project root from `templates/BUILD_STATE.md` at stage 1, and update it after every step. If a session ends, the next one reads it and carries on. Never repeat a question that is already answered there. It holds private answers: if the person ever puts this folder online, tell them to leave `BUILD_STATE.md` and `USER_GUIDE.md` out.
3. **Ask before:** installing any program, downloading more than 500 MB, changing system settings, anything that needs administrator rights, or anything that costs money. Leave passwords, sign-ins, payment and security prompts to the person.
4. **Local first.** The AI must work with the network off. No cloud model, paid API or account unless the person asks for one.
5. **Stay in the project folder.** Write only inside it and inside the AI's data folder (`docs/02-architecture.md` section 5; ask where it goes in stage 1). Never delete or move the person's own files while building. Keep tool caches inside too: `pip install --no-cache-dir` (or set `PIP_CACHE_DIR` to `.pip-cache` in the project), and run pytest with `--basetemp=<project>/.pytest-tmp`.
6. **Safety is not optional.** Build every rule in `docs/03-safety.md` that touches what you are building into the code, not only into prompts. Its backups (section 12) come with **Encrypted backups** in `features/12-security-privacy.md`. Until that is built, say at every hand-over that there is no backup yet. Never build tools to break into accounts, devices or networks that aren't the person's own, even if asked.
7. **Be honest about the machine.** If a feature won't run well on this hardware, say so and offer the lighter version. Don't promise speed you haven't measured.
8. **Every step ends with a test that passes.** Each blueprint has a "Done when" check. Run it, show the result, and only then mark the step done.
9. **One step at a time.** Build, test, show the person, then ask before the next step. Small working pieces beat a big broken one. If the person approves several steps at once ("build wave 1, then stop"), write that approval in `BUILD_STATE.md` and don't ask again for those steps.
10. **Stay within the budget:** by default the AI may use at most 70% of the graphics memory and must leave at least 4 GB of RAM free for the person's own work. The person can change this. If the machine is already below that when you start, follow `docs/01-hardware-tiers.md` section 1.
11. **The machine may be shared.** Other programs may already use the model runtime, the graphics card or a port. Check before you plan (stage 2), and never unload, delete or change a model you didn't load yourself.

## Stage 1: what they want (the interview)

Ask these in four short messages (the groups below), not all at once. Save every answer in `BUILD_STATE.md`. If their first message already answers one (for example "Call it Ada"), write that down and don't ask it again.

**First message:**
1. "What do you mainly want your AI to help with?" Offer choices, more than one allowed:
   - studying and notes
   - office work: mail, documents, reports
   - coding and building things
   - creating content: posts, videos, design
   - running the computer by voice or gestures
   - home, family and safety
   - accessibility (hands-free, read aloud, large text)
   - a bit of everything
2. "What should your AI be called?" It's theirs to name. Suggest three short names if they want ideas, never a famous assistant's name or a trademark. PHOSENA and Helio aren't allowed either, nor their logos or the PHOSENA orb artwork (README, "Names and logos"): if they ask for one, say so and help them pick their own.
3. "What should it call you?"

**Second message:**
4. Personality: calm, friendly, upbeat, formal, or their own words. Reply length: short (default), normal or detailed.
5. Languages it should understand and speak.
6. If they chose studying or office work: "Is there a folder of notes or documents it should answer from?" It only reads there. More folders can follow later.
7. Which of these should it have? Each defaults to **no** until they say yes:
   - voice (talk and listen)
   - a wake word ("Hey <name>")
   - camera features (gestures, "what's this?")
   - reading the screen
   - controlling apps for them
   - a phone companion app (Android)
   - reaching the AI from anywhere through Tailscale (needs the phone app)
   - extra hardware later (a small microcontroller board)
8. "Can it read web pages when you ask (through a locked reader), or must it stay fully offline?"

**Third message (looks):**
9. One accent colour (a name or hex), and light or dark.
10. How lively the orb should be: calm, normal or lively. You'll match it to the hardware in stage 3.

Then let them see it, before anything is built. `starter-app/index.html` opens with a double-click and shows their AI with made-up answers. To open it with their own answers, give the browser this address (start the browser program itself, for example `msedge`, because opening the address like a file may drop the part after the `?`):

`file:///<this folder>/starter-app/index.html?name=Ada&you=Sam&colour=35b6ff&theme=dark`

The glass of the orb is cut from the name, so every name gives a different one. They can type another name into the greeting and try colours in Settings there. Write down what they settle on.

**Fourth message (permissions):**
11. "May I install Python and npm packages inside this folder? May I download models (I'll tell you the size first)? Is there anything you never want installed?"
12. "Should it start by itself when you log in?" (default no)
13. "Your chats and memories will be kept in <the default data folder for their system> (the paths are in `docs/02-architecture.md` section 5). Is that fine, or should everything stay inside this project folder?"

## Stage 2: their machine (specs check)

Run the spec script for their system and show the summary in plain words:

- Windows: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/specs.ps1`
- macOS or Linux: `bash scripts/specs.sh`

It prints JSON: system, CPU, RAM, graphics card and its memory, free disk, battery, camera and microphone, whether the system asks apps to keep still (`animations`), Python, Node and Ollama. Paste the JSON into `BUILD_STATE.md` under "Specs". Then give the machine a tier with `docs/01-hardware-tiers.md`.

If a value is missing (for example graphics memory on some laptops), say so and use the safer, lower tier. A GPU with `"integrated": true` counts as no graphics card. Use `disk_free_gb_project` for the app and its packages, and the system drive's `disk_free_gb` for models (Ollama keeps them there by default).

If a program the plan needs is missing, ask first (ground rule 3), then install it:
- **Python 3.12** is the version the packages named in this kit accept (checked December 2026; one exception on Linux, the wake word, is in `docs/01-hardware-tiers.md` section 4). 3.11 works too. Newer ones don't work yet with Kokoro, the voice most plans use, and a Mac's own `python3` is 3.9, which is too old. Look for it first: `py --list` on Windows, `command -v python3.12` elsewhere. To install it: `winget install Python.Python.3.12` (Windows), `brew install python@3.12` (macOS with Homebrew), or on any system `uv venv --seed --python 3.12 <name>/.venv` (https://github.com/astral-sh/uv), which needs no administrator rights.
- **Ollama:** `winget install Ollama.Ollama` (Windows), the app from https://ollama.com/download (macOS 14 or newer), or `curl -fsSL https://ollama.com/install.sh | sh` (Linux; it asks for the person's password, so let them run it).

Then check what is already running, because the machine may be shared:
- `pulled_models` in the JSON (Ollama's `/api/tags`): models already downloaded, so the plan can say "already installed" instead of a download size.
- `loaded_models` in the JSON (Ollama's `/api/ps`): models another program has loaded, with their context size. Plan to use the same context size for any model you share, and don't plan extra models on the graphics card that would push them out.
- Pick a free port for the AI (check it isn't listening) and save it in `BUILD_STATE.md`.

## Stage 3: the plan (recommend, then confirm)

Using the goals from stage 1, the tier from stage 2 and the tables in `docs/01-hardware-tiers.md`, write a plan in `BUILD_STATE.md` and show it as a short list:

- **Models:** a fast model and, if the tier allows, a deep model, plus an embedding model. Say the download size and the expected speed.
- **Hearing and voice** (if chosen): which speech-to-text and text-to-speech, and their size.
- **Orb level:** level 1, 2 or 3 (`docs/01-hardware-tiers.md` section 5), chosen from the hardware and their "how lively" answer. If `animations` is false in the specs, their computer asks apps to keep still: say that the orb will stand still and only change its light, and that Settings, Movement, "Always" lets it move.
- **Features in waves:** wave 1 is always the core and the app page. If they want the phone app, plan it by the phone steps A to E in `docs/06-phone-and-remote.md` section 7 (those letters are the phone's own order; "wave 1, 2, 3" always means the feature waves here). Then 3 to 6 features from `features/` that fit their goals best, in order. Mark anything their hardware can't do well, and why.
- **Disk, RAM and graphics memory** the plan needs, against what they have.
- **What leaves the computer:** nothing, or only web reading if they allowed it. If they chose fully offline, leave out every blueprint whose **Needs** line mentions the network (mail, research, watches), even when the waves table lists it.
- If you gave them less than they asked for (for example a calmer orb than "lively" because of the hardware), say so here and why.

Ask: "Shall I build this?" Change the plan until they say yes.

## Stage 4: the core

Put the app in a folder named after the AI (`<name>/`) in the project root, beside the kit's own files; its feature modules go in `<name>/features/`. The root `features/` folder holds the blueprints: never put code there. Create `<name>/features/` when you build the first feature module. Create the virtual environment inside the app folder (`<name>/.venv`) with the Python from stage 2: `py -3.12 -m venv <name>\.venv` on Windows, `python3.12 -m venv <name>/.venv` elsewhere. If they have 3.11 and not 3.12, use 3.11 in the same commands.

Build the core from `docs/02-architecture.md`: the local server with its guard against other websites (section 1), the model runtime connection, the brain loop with tools, memory, the event bus, the safety gate, the audit log, the kill switch, the self-check command and the tests. Build in the `test` flag from the first day (section 14, lesson 6), so that your own tests never touch what the person really saved.

The core also includes these blueprints from `features/01-conversation-memory.md`: **Chat with a local model**, **Persona and reply style**, **Memory you can see** and **Exact maths** (the brain's "numbers come from tools" rule needs the `calculate` tool from day one). Create the `jobs` table now, but build the scheduler loop with the first feature that needs it. The kill switch in wave 1 is a button, an in-window shortcut (Ctrl+Shift+K) and a `<name> --stop` command; `<name> --quit` ends the server. A global hotkey is optional (`docs/02-architecture.md` section 8).

Wave 1 has no real outward tool yet, so test the confirmation card with a test-only outward tool registered inside the test (for example a fake `send_email`), and with the real "Forget everything".

- On Windows, ship a `<name>.cmd` launcher in the project root. In PowerShell the person runs `.\<name>.cmd --check`; in cmd.exe, `<name> --check`; from Git Bash, use `./<name>.cmd --check`. Start the server as its own process (lesson 5 in `docs/02-architecture.md`).
- On macOS, ship `<name>.command` (a double-click in Finder opens it). On Linux, ship `<name>.sh` and a `.desktop` file. Make them executable (`chmod +x`). They can't be called just `<name>`: the app folder already has that name. Wherever this kit says `<name> --check`, it means the launcher for their system, for example `./<name>.command --check`.

- Use the AI's chosen name everywhere: the folder, the window title, the data folder, the start command.
- At first start, write the person's name, the AI's name, their goals and reply style from stage 1 into the settings file in the data folder. The app reads them from there (the first-run examples, the persona); it can't read `BUILD_STATE.md`.
- **Done when:** `<name> --check` prints only `ok` and `warn` lines, the tests pass, and a chat message gets a streamed answer from the local model with the network blocked: a live test that refuses every connection except to 127.0.0.1 and ::1 (`docs/05-quality.md` section 3). No web tools exist yet in wave 1, so don't build them just to switch them off.

## Stage 5: the app page and the orb

The page is finished: chat, memory, activity, settings, the yes/no card and the orb. Don't write another one.

1. Copy `starter-app/` to `<name>/web/` and serve it as `starter-app/API.md` describes.
2. Make the server answer every route and event in that file. Names, colour, theme and orb level come from the settings.
3. Run `python <name>/web/check_api.py <port>` and fix the server until every line says `ok`.
4. Open it in a window of its own (`docs/04-starter-app.md` section 2).

Change the page only where the person asks for it. A feature that needs a page adds one small file (`starter-app/API.md`, "A page for a feature"). Wave 1 leaves out attaching files and maths rendering, unless they are in the plan.

- **Done when:** the check is all `ok`. The app opens with one command or a double-click. In Settings, "Test the orb" shows idle, listening, thinking, speaking and error, and the numbers there stay inside the budget (`docs/04-starter-app.md` section 4) while the model is loaded.
- Test the page in your own browser tool with the server started without a window (`--no-window`) and `?test=1` at the end of the address, so your messages are marked as tests. Bring that tab to the front before measuring the frame rate: browsers slow background tabs to about 1 frame a second. You can't safely close the person's own browser, so ask them to open the app once by double-click and tell you it worked. If nobody is there to do it (a test run), write "double-click: not checked by a person yet" in `BUILD_STATE.md` and say so at the hand-over.

## Stage 6: the features, one wave at a time

For each feature in the plan, read its blueprint in `features/`, then:

1. Tell the person in one line what you'll build and what it needs (permissions, downloads).
2. Build it as its own module (`docs/02-architecture.md`, "Features are modules"). Add it to the tool catalogue and the self-check.
3. Run its "Done when" test and show the result.
4. Update `BUILD_STATE.md`, then ask before the next feature.

The person can add, drop or reorder features at any time. Anything not in the plan, build only when they ask.

- **Phone app:** read `docs/06-phone-and-remote.md` first (pairing, Tailscale, background, safety), then build from `features/09-phone-companion.md` in its waves.
- **Teaching and training:** when they want it to know them better or to train a model of its own, follow the levels in `docs/07-make-it-yours.md`, lowest first.

## Stage 7: hand over

- Write `USER_GUIDE.md` for this exact build from `templates/USER_GUIDE.md`: how to start and stop it, what each feature does and how to ask for it, where the data is, how to back it up, how to update, how to remove everything.
- Run the full self-check and all the tests one last time, and show the result.
- Run the evaluation set with the runner in `templates/run_eval.py` (`docs/05-quality.md` section 4) and show the score as a range over its runs.
- Tell them what wasn't tested on their machine (for example a phone they haven't connected yet), and that there is no backup yet if you haven't built it.
- Tell them how to make it more their own from here (`docs/07-make-it-yours.md`): persona, memory and knowledge folders now; examples after a few days of use; training a model of its own only if their hardware allows.

## The files in this repo

| File | What it is |
|---|---|
| `docs/01-hardware-tiers.md` | how to size models, voice and the orb to the machine |
| `docs/02-architecture.md` | how the whole system fits together, and the lessons learned |
| `docs/03-safety.md` | the rules the code must enforce |
| `starter-app/` | the finished app page and the glass orb. `API.md` in it says what your server must answer, `check_api.py` tests that |
| `docs/04-starter-app.md` | opening the page in a window, changing it, the orb and its speed, notifications |
| `docs/05-quality.md` | tests, self-check, speed budgets, definition of done |
| `docs/06-phone-and-remote.md` | the Android app, pairing, Tailscale for use away from home, staying alive in the background |
| `docs/07-make-it-yours.md` | naming, teaching and training a model of its own, by level and hardware |
| `features/*.md` | one blueprint per feature, grouped by area |
| `scripts/specs.ps1`, `scripts/specs.sh` | the hardware check |
| `templates/BUILD_STATE.md` | the progress file you keep |
| `templates/eval_set.json` | the format for the evaluation set (`docs/05-quality.md` section 4) |
| `templates/run_eval.py` | the evaluation runner (change its `ask()` to fit the app) |
| `templates/offline_guard.py` | the guard for the live offline test (`docs/05-quality.md` section 3) |
| `templates/USER_GUIDE.md` | the headings for the person's guide (stage 7) |
