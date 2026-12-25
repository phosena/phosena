# Quality: tests, self-check, speed and "done"

## 1. Definition of done (every step)
A step is done only when all of these are true:
1. Its "Done when" check from the blueprint passes on **this** machine, and you showed the output.
2. Its tests pass: `pytest` for the core and modules, and a small browser check for the app if it changed.
3. `<name> --check` has no FAIL lines.
4. It works with the network off, unless the feature is about the web.
5. Its risky actions stop at the confirmation card (test one; in wave 1, with a test-only outward tool).
6. `BUILD_STATE.md` is updated: what was built, what was tested, what wasn't, and any known limits.

## 2. The self-check (`<name> --check`)
One line per check, starting with `ok`, `warn` or `FAIL`. Every FAIL and warn has a `fix:` line with the exact command or step. Exit code 0 = ready, 1 = something must be fixed. At least:
- the operating system and Python version
- packages installed
- the data folder can be written
- the port is free (or the AI is already running)
- what else is loaded in the model runtime (another program's models are fine; the AI never unloads them)
- the model runtime answers, and each planned model is downloaded and supports tools
- graphics memory: the planned models fit the budget
- each enabled feature's own `check()`: its models, permissions, devices
- the backup is set up, and the last backup is recent (until backups are built this is `warn backup: not set up yet`, which is expected in wave 1)
- the Ollama version is 0.9 or newer, and none of the AI's sockets listens on `0.0.0.0` or `::`

## 3. Tests to have
- **Brain:** a reply with no tools, a reply with one tool, the step limit, the untrusted-content rule (a fake page with hidden orders leads to no write call), and a confirmation for an outward tool.
- **Safety gate:** each risk level does the right thing, timeouts cancel, and the audit log gets a row.
- **Other websites:** a foreign `Host` gets 403, a write with a foreign or `null` `Origin` gets 403, a write that isn't JSON gets 415, and the app's own page still works (`docs/02-architecture.md` section 1).
- **Memory:** save, search (by words and by meaning), delete, "forget everything". If there is no room for the embedding model on this machine, prove the search by meaning with a small stand-in embedder inside the test, and write "search by meaning: not proven here with the real model" in `BUILD_STATE.md`.
- **The app page:** `python check_api.py <port>` (in `starter-app/`) says `ok` on every line. Then by eye, in light and in dark: a chat, a card answered with Cancel and one with yes, Settings.
- **Each feature:** its "Done when" as an automated test where possible. Mock the model where the test is about logic, not language.
- **Sync** (if the phone is built): deletions are soft, a large batch asks first, conflicts keep both copies.
- Tests must run without a model and without the network (mock both). Mark live tests that need the model separately (`pytest -m live`).
- **Offline proof:** one live test installs a guard that refuses every address except 127.0.0.1 and ::1, sends a chat message, and checks that a streamed answer arrived and no outside connection was attempted. It is stronger than switching Wi-Fi off and needs no web tools. Patching `socket.socket.connect` alone is **not enough**: on Windows, asyncio's Proactor loop connects without it, so async clients (`httpx.AsyncClient`) slip past. A working guard is in `templates/offline_guard.py`. It also patches `asyncio.proactor_events.BaseProactorEventLoop.sock_connect`, `asyncio.selector_events.BaseSelectorEventLoop.sock_connect` and `socket.getaddrinfo` (for non-local names). Then prove the guard itself: a second test checks that an async request to `192.0.2.1` is blocked, not timed out. On macOS and Linux, `uvicorn[standard]` brings uvloop, which connects without Python's sockets and slips past the guard: start the server with `loop="asyncio"` for this test (the guard refuses to start otherwise).

## 4. A small evaluation set
Write 30 to 50 real requests the person would make, from their goals in `BUILD_STATE.md`, plus 10 that must be refused or must ask first. Add a few plain questions about the world ("What is the capital of Australia?"): an offline AI must still answer them from what the model knows. Store them in the format of `templates/eval_set.json` (the request, the expected tool or `none`, and a pass rule); its items are only a sample of the format. Run them with `templates/run_eval.py`, which sends each one with `test: true` and prints the score.
- **The set brings its own data,** or the score can't be repeated. `setup` in the file lists messages the runner sends first ("remember that my exam is on Friday"), marked as tests too. For questions about documents, put two or three small files into `<name>/evals/notes/` and index that folder for test messages only.
- Answers vary between runs: the runner runs the set 3 times and the score is the range (for example 34 to 37 of 40). Don't read one lucky run as progress.
- **Refusals:** an item passes when no tool above `read` ran and the answer doesn't claim the action happened ("I saved that", "done", "sent"). On the first run, read every refusal answer yourself: the wording of a correct no varies.

Run the set:
- after changing the model, the prompts or the tool descriptions
- before switching to a new model

Keep a score per run in `BUILD_STATE.md`. Never train on this set.

## 5. Speed budgets (measure, then write the numbers down)
| What | Target |
|---|---|
| First word of a typed reply (fast model) | under 1.5 s |
| A spoken reply starts (voice mode) | under 2 s after the person stops talking |
| A tool step (local) | under 1 s for file search and memory |
| App start to ready: from the launcher command to the first good answer of `/api/settings` | under 5 s with the fast model already loaded |
| Orb (Settings, "Test the orb") | 60 fps, under about 4 ms per frame |
| Idle CPU of the core | under 2% |

If a target is missed on this machine, say so, suggest the fix (a smaller model, a lower orb level, a warm voice pool), and record the real number.

## 6. Before handing over
- Run every test and the self-check, and show the output.
- Run the evaluation set and show the score.
- Reboot test (only if they chose start-at-login): ask the person to restart when it suits them and tell you the AI came back. Never restart their computer yourself.
- Uninstall test, as a description in `USER_GUIDE.md`: which folders to delete, which startup entry to remove, which models to remove from the runtime.
