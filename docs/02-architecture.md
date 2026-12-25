# Architecture: how the whole system fits together

This is the shape that works for a personal AI on one computer, with an optional phone and optional hardware. Build the core first (sections 1 to 9), then add features as modules (section 10). Section 14 lists lessons that cost real time to learn.

Default stack (change it only with a reason): **Python 3.12 with FastAPI** for the core (3.11 works too; newer versions don't work yet with the recommended voice), **Ollama** (or llama.cpp) for the models, **SQLite** for storage, a **local web page** for the app (optionally wrapped later in Tauri). Every piece is open source and runs offline.

## 1. The processes

```
                 +------------------------------+
  app window --->|  core server (127.0.0.1)     |<--- phone app (paired, TLS)
  (web page)     |  brain loop, tools, memory,  |
  voice, orb <---|  events, scheduler, safety   |<--- optional board (signed UDP)
                 +--+---------+---------+-------+
                    |         |         |
             model runtime  sandboxed   sensor workers
             (Ollama)       web reader  (camera, wake word,
                            code runner  screen) in own venvs
```

- **Core server:** one long-running process. Bind to `127.0.0.1` only. There's no login on the local page, so it must never listen on `0.0.0.0` or `::`. The phone gets its own paired, encrypted listener (section 11, checked by device token), bound to the computer's exact home and Tailscale addresses, one socket each, never to `0.0.0.0`. The self-check fails if any of the AI's sockets listens on all addresses.
- **Other websites are outsiders too.** Any page open in the person's browser can send requests to `127.0.0.1`, so listening there isn't enough protection. Put one guard in front of every local route:
  - Refuse (403) a `Host` header that isn't `127.0.0.1:<port>` or `localhost:<port>`. This stops DNS rebinding, where a website's name suddenly points at this computer.
  - Refuse (403) an `Origin` header that isn't the app's own, on every write and every WebSocket. A sandboxed frame sends `null`: refuse that too. Requests with no `Origin` (the command line, tests) are fine.
  - Accept writes only as `application/json`, and uploads only as `application/octet-stream` (415 for anything else; a DELETE without a body is fine), so a page can't post a form. Never send CORS headers that let other sites in.
  - A GET never changes anything.
- **Model runtime:** Ollama as a separate program. The core talks to it over HTTP (`/api/chat` with `tools`, `/api/embed`).
- **Sandboxed workers:** anything that touches untrusted input (web pages, model-written code) runs in a separate, limited process (section 7).
- **Sensor workers:** the camera, the hands tracker, the wake word and screen capture each run as their own process with their own virtual environment. Heavy or crash-prone libraries (MediaPipe, OpenCV) can't take the core down. They send small messages to the core over localhost UDP or HTTP.
- **Start at login:** a shortcut in the startup folder (Windows), a LaunchAgent (macOS) or a systemd user unit (Linux) runs the core without a console window. The app window and workers are started by the core when needed.

## 2. One reply: the brain loop

```
message -> safety pre-check -> fast model with a short tool list
   -> answers directly                      (most messages)
   -> calls a tool -> safety gate -> run -> result back to the model -> ...
   -> hands over to the deep model           (planning, long writing, hard reasoning)
-> stream the answer to the app -> save -> emit events
```

- **Two models, two jobs.** The fast model (always loaded) routes, picks tools, fills tool arguments and answers simple things. The deep model (loaded on demand) plans multi-step work, writes long text and reasons. The fast model hands over by calling a `think_deeper` tool, or the person picks "Deep" in the app.
- **Short tool lists.** Small models pick the wrong tool when they see 50. Up to about 10 tools, send them all. Past that, give the model the 6 to 12 tools most likely for this message: embed each tool's description once, and pick the closest ones to the message plus the always-on basics. Include 1 or 2 example calls in each description. Small models also over-call read tools (memory search for a greeting or a sum), so every description says when **not** to use it too ("not for general knowledge, maths or small talk"). A call to a tool that wasn't offered for this message is refused and logged; keep the safety tests independent of which tools were picked.
- **Check the format.** Small models invent tool names and arguments. Check every call against its JSON schema in code, refuse what doesn't fit, and tell the model in one line what was wrong. The runtime's own JSON setting (`format` in Ollama) shapes the text of an answer, not the arguments of a tool call: use it for one-off structured answers.
- **Step limit.** At most 8 tool calls per reply (configurable), then answer with what you have: send that last round without tools.
- **Numbers come from tools.** Any calculation goes through a maths tool (SymPy for exact maths, plain Python for arithmetic), never from the model's head. State figures only from tool results. A prompt rule alone isn't enough for small models ("2 + 2" gets answered from the head): when the message holds an arithmetic expression (a simple regex), the code runs `calculate` itself first and gives the model the result.
- **Personal facts come from tools too.** Small models answer "when is my exam?" from whatever is in front of them. When the message is about the person or their documents ("my", "I", "did I", "in my notes"), the code searches memory, and the knowledge folders if there are any, before the model answers, and gives it what it found. That counts as the tool call.
- **Streaming.** Send tokens to the app as they come (Server-Sent Events or a WebSocket). Show a short live trace of tool steps ("reading 2 files...").
- **Reply length.** Default 1 to 3 sentences, and about 40 words when spoken. Longer only when asked or when the task needs it (a document, a plan). Put this in the system prompt and enforce it in the voice path by cutting at a sentence end.
- **The untrusted-content rule.** Once a reply has read a web page, an email, an attached file or a screen, the rest of that reply may only use read-only tools until the person speaks again. Instructions hidden in a page then have nothing to act on. This is the most important safety rule in the brain.

## 3. Tools and their risk levels

Every tool is registered with a name, a description, a JSON schema, a risk level and a handler:

| Risk | Examples | Rule |
|---|---|---|
| `read` | search memory, find a file, read a page, check the weather | runs freely |
| `local_write` | save a memory, create a draft, copy files into a new folder | runs, shows what it did, has Undo where possible |
| `outward` | send a message or mail, post, call a phone, share a file | **asks first**, showing exactly what will go where |
| `destructive` | delete, overwrite, move the person's files, change settings, pay | **asks first**, with a clear summary and no default "yes" |

The safety gate (section 8) enforces this in code. The model can't skip it, even if told to.

## 4. Features are modules

Each feature is one module (one file, or one folder for big ones) with a small, fixed interface:

```python
NAME = "file_finder"
DESCRIPTION = "Find files from a loose description (name, type, date). Never opens them."
EXAMPLES = ["find that biology PDF from October", "where's my resume"]
TOOLS = [ ... tool definitions with risk levels ... ]

def start(ctx): ...          # optional: background work, subscribe to events
def check(): ...             # returns [("ok"|"warn"|"FAIL", text, fix)] for the self-check
def handle(text, ctx): ...   # optional: direct trigger phrases ("<name>, find ...")
def api(action, body, ctx): ...  # optional: the module's page talks to it at /api/f/<NAME>/<action>
PAGE = "notes.js"           # optional: its page in the app (starter-app/API.md)
```

Tool handlers get `(args, ctx)`, where `ctx` carries the reply's details, including the `test` flag (lesson 6).

- The core **discovers** modules in its `<name>/features/` package at start-up (not the kit's root `features/` folder, which holds the blueprints) and builds the tool catalogue from them. Adding a feature means adding a file; nothing else changes.
- Each module can be **switched off** in settings. Off means its tools disappear from the catalogue, its page leaves the navigation, and its background work stops.
- `ctx` gives a module what it may use: the brain (ask the fast or deep model), memory, the event bus, the scheduler, the safety gate, notifications, the data folder. Modules don't import each other; they talk through events.
- Cache the catalogue, but rebuild it when a module is added or switched, so the model never sees a stale list.

## 5. Memory and storage

One SQLite file in the data folder. The default is outside the project, so it survives re-cloning and can never be committed: `%LOCALAPPDATA%\<Name>` on Windows, `~/Library/Application Support/<Name>` on macOS, `~/.local/share/<name>` on Linux. An environment variable (`<NAME>_DATA`) can point it elsewhere. If the person chose to keep everything inside the project, make `data/` there the default in the code itself (`.gitignore` already excludes it), not only something the launcher sets: a server started another way must not open a second, empty data folder.

| Table | Holds |
|---|---|
| `chats`, `messages` | conversations, with soft delete (a `deleted_at` column), and with each answer its trace line and its sources |
| `memories` | facts the person asked it to remember, with source and date. Always visible and deletable in the app. |
| `embeddings` | vectors for memories and document chunks (sqlite-vec, or a NumPy array file for small sets) |
| `events` | the event log (section 6), trimmed by age |
| `audit` | every tool call: when, which tool, the arguments (secrets masked), the result, who approved |
| `settings` | feature switches, budgets, the persona |
| `jobs` | scheduled and recurring work (section 9) |

Tables that hold what the person saved (chats, memories, and each feature's own) have a `test` column (section 14, lesson 6).

- **Memory is opt-in:** save a fact when the person says "remember", or when the model proposes it and they accept. Never silently store private details.
- **Knowledge folders:** folders the person picks are indexed. Files are converted to text (MarkItDown or Docling for Office/PDF, OCR for images), cut into chunks of about 500 to 800 tokens with overlap, embedded, and searched with embeddings plus keyword search (hybrid). Re-index on change (watch file modified times).
- **Vectors that are missing:** what is saved while the embedding model can't be loaded gets no vector, and only a search by words finds it. Keep track of those rows and add their vectors later, when there is room for the model.
- **Backups:** a nightly encrypted, versioned copy of the data folder (section 12 in safety).

## 6. The event bus

Every feature can **publish** and **subscribe**. This one piece makes features chain together ("when the download finishes, tell my phone").

- An event is `{type, time, source, data}`, for example `{type: "download.finished", data: {file: ...}}`. Use dotted names; reserve a few: `chat.reply`, `alert`, `job.done`, `presence.changed`, `gaming.on`.
- In-process pub/sub (an asyncio queue per subscriber) for modules. Server-Sent Events at `/events` for the app and the phone.
- Log events to the `events` table so routines and the timeline can look back.
- Never let one slow subscriber block the others. Each subscriber gets its own queue with a size limit, and old events drop first.

## 7. The sandboxed web reader and code runner

Web pages and model-written code are the two most dangerous inputs.

**Web reader** (a separate process, started per request or kept in a pool):
- It gets only a URL or a search query. It never gets chats, files, memories or keys.
- Limits: memory (for example 300 MB), time (25 s), no child processes, no clipboard, no access to the data folder. On Windows use a Job Object; on Linux bubblewrap or a seccomp profile; on macOS `sandbox-exec`.
- Refuse private and local addresses (localhost, 10.x, 192.168.x, 172.16 to 31.x, link-local, `.local`), so a page can't make it attack the home network. Re-check after redirects.
- Return **plain text only**: strip scripts and styles, keep headings, lists and links as text (Readability-style extraction). Cut to a size limit.
- Search order: a free search page (DuckDuckGo HTML), then a second engine, then Wikipedia. Strip email addresses and long numbers from search terms before they leave.

**Code runner** (only if they build coding features): run model-written code in a container, a micro-VM (E2B or Firecracker), or at least a separate low-rights user with no network. Never run it in the core process.

## 8. The safety gate and audit

One function every tool call passes through: `gate(tool, args, ctx) -> allowed | ask | denied`.

- `read` runs. `local_write` runs and is logged. `outward` and `destructive` return `ask`: the app (or the phone) shows a card with exactly what will happen, and the call waits until the person taps Allow or Cancel. A timeout means Cancel.
- The untrusted-content rule (section 2) lives here: after untrusted input in this reply, anything above `read` is denied.
- Feature permissions (camera, microphone, screen, location) are checked here too. A feature can't turn on a sensor that's switched off in settings.
- Every call is written to `audit`. Settings has a page that shows it.
- **Kill switch:** a button, an in-window shortcut (default Ctrl+Shift+K) and `<name> --stop` stop all running jobs, cancel model requests, unload the models this AI loaded itself, and pause every sensor. It's a separate code path that doesn't depend on the brain. If the model runtime is shared (another program's model is in `/api/ps`), cancel requests instead of unloading. The two lists of whose models are loaded (`docs/01-hardware-tiers.md` section 3) are in the data folder, so `--check` and `--stop` from another process know them too. `<name> --stop` keeps the AI running; `<name> --quit` ends the server. A global hotkey is a later addition: on Windows a small thread calling `RegisterHotKey` through `ctypes`; elsewhere a desktop-shell shortcut that runs `<name> --stop`. Avoid keyboard-hook libraries, which antivirus tools often flag.

## 9. Scheduler and background work

- A persistent job table plus a loop (APScheduler, or a simple asyncio loop that checks every 30 s). Jobs survive restarts.
- Job kinds: at a time (reminders), every N minutes (watches, health checks), on an event (routines), when idle, and when charging (phones).
- **One heavy job at a time on the graphics card.** A small queue in front of the model runtime stops the deep model, a vision model and a transcription from fighting over memory.
- **Full-screen mode:** when a full-screen app (a game, a video call) is in front, unload the models this AI loaded (`keep_alive: 0`, never a shared one), pause sensors and queue background jobs. Resume when it closes. Exclude the AI's own windows from the check.

## 10. The app and the voice path

- The app is the ready page in `starter-app/`, served by the core: the chat, the orb, memory, activity, settings, and a page per feature that needs one. `starter-app/API.md` lists the routes and events it needs, `docs/04-starter-app.md` the rest.
- **Voice path:** microphone -> voice activity detection -> speech to text -> brain (short-reply mode) -> text to speech -> speaker. Stream text-to-speech sentence by sentence, so it starts talking within about a second. Let the person interrupt: stop speaking when their voice starts (barge-in).
- Keep the speech models warm in a small worker pool, so replies don't wait for a model load.

## 11. The phone companion (optional)

The full guide is `docs/06-phone-and-remote.md`. In short:

- **Pairing:** the laptop shows a QR code holding its address, a one-time code and its certificate fingerprint. The phone pins that certificate: TLS with a self-signed certificate plus pinning, so nobody on the Wi-Fi can pretend to be the laptop.
- **Finding each other:** a small UDP broadcast on the home network. For away from home, a private network such as Tailscale, never an open port on the router.
- **The phone uses the laptop's brain.** The phone app is a thin client: chat, voice, alerts, a few sensors. Big models stay on the laptop.
- **Live line:** the phone holds a long-poll or Server-Sent Events connection for events (alerts, calls, find-my-phone).
- **Chat sync:** two-way, with timestamps and soft deletes. Never sync a large batch of deletions without asking. Keep a backup before any sync that removes more than a few items.

## 12. Health, self-check and self-healing

- `<name> --check` runs every module's `check()` and prints `ok` / `warn` / `FAIL` lines, each FAIL with a `fix:` line. Exit code 0 means ready. `docs/05-quality.md` has the list.
- `/api/status` reports: models loaded, graphics memory used, queue length, workers alive, last errors.
- A watchdog restarts a crashed worker (with back-off), and logs it. If something keeps failing, raise one alert, not one per minute.
- Logs rotate (for example 5 files of 5 MB) and never contain secrets.

## 13. Updating

- Store a schema version in `settings`. Each update runs numbered migrations once.
- Before an update, take a backup of the data folder.
- Keep feature modules independent, so one broken module is switched off by the self-check instead of stopping the whole AI.
- How the person updates: stop the AI, back up, pull the new code (or ask their coding agent to apply a change), reinstall packages, start it; migrations run once on start. Write these steps into `USER_GUIDE.md`.

## 14. Lessons learned (save yourself the pain)

1. **One context size everywhere.** Mixing `num_ctx` values reloads the model on every switch.
2. **Small models and long tool lists don't mix.** Retrieve a short list per message (section 2).
3. **Never name an event field `id` if the app numbers events with `id`.** It silently overwrote the app's event counter once. Prefix feature fields (`job_id`, `pid`).
4. **The Windows Store `python` alias isn't Python.** Look for the `py` launcher first, then check that `python --version` really answers.
5. **Don't start the long-running server from a tool step that gets stopped later.** Stopping the step kills the server too. Start it as its own process.
6. **Mark test traffic.** Messages sent by the coding agent while testing must carry a `test: true` flag. A test may read real data, but whatever it saves is tagged as a test: the person never sees it, other test messages do, and it is removed at the next start. A test can only delete test rows. Habit learning and usage stats skip it. The flag must never skip real safety confirmations. When you test through the app itself, open it with `?test=1` so the page sends the flag too.
7. **A new feature can take up to the catalogue cache time to show up for the model.** Rebuild the catalogue when modules change, and never test a brand-new feature through chat before it's in the catalogue: the model will pick a wrong, similar tool.
8. **Watch out for sync deletes.** One bad sync can wipe a whole chat history on both devices. Use soft delete, keep backups, and ask before bulk removals.
9. **Fresh pages for watches.** A web watch that reads a cached page reports old news. Check the page date or headers before alerting.
10. **Measure on the real machine.** Speed and memory numbers from someone else's machine are only a guess.
11. **Reminders never show the note on a lock screen or in a notification.** Show "Reminder" and the time; the text only inside the app.
12. **Short, plain replies win.** People switch off assistants that talk too much. Default short, longer on request.
13. **Starting and stopping the server on Windows.** Start it with `subprocess.Popen(..., creationflags=CREATE_NEW_PROCESS_GROUP | CREATE_NO_WINDOW)`, have the server write its own PID to the data folder (a venv's `python.exe` on Windows is a launcher, so `Popen(...).pid` is not the server's PID), and make `<name> --quit` end that PID only. Uvicorn's graceful stop waits for open connections and the `/events` stream never closes, so on shutdown close the event streams first and force the exit after about 3 seconds; `--quit` waits for the PID to end, then removes the PID file. To check whether a PID is alive use `psutil.pid_exists(pid)`: on Windows `os.kill(pid, 0)` sends CTRL_C_EVENT to a console group instead of checking. On macOS and Linux, start it with `start_new_session=True` instead of the creation flags; the rest is the same.
14. **Don't offer an escape tool for everything.** A "think deeper" tool offered on every message makes small models detour through it for requests they simply can't do (send mail, post, delete a folder), costing seconds. Offer it only when the message matches a planned tool, and keep a short "I can't do this yet" list in the system prompt.
15. **macOS gives permissions to programs, not scripts.** The microphone, camera, screen recording and accessibility permissions go to the program that started Python (Terminal, or the coding agent's own app). Test each sensor from the launcher the person will use, and tell them which switch to turn on in System Settings, Privacy & Security. A program started at login by a LaunchAgent may never get the question, so test the sensors again after setting that up.
