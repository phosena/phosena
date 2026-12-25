# The ready page and its server

This folder is the finished page of the AI: chat, memory, activity, settings, the yes/no card and the glass orb. It is plain HTML, CSS and JavaScript, with no build step and nothing loaded from the internet. The agent writes the server behind it. This file says what that server must answer.

| File | What it is |
|---|---|
| `index.html`, `style.css`, `app.js` | the page |
| `orb.js` | the orb. The glass is cut from the AI's name: the same name always gives the same shards, another name gives other ones |
| `preview.js` | a pretend server, so the page can be seen before anything is built |
| `type.woff2`, `type-licence.txt` | the font (Schibsted Grotesk) and its licence |
| `check_api.py` | asks a running server for everything below and says what is missing |

## See it first

Open `index.html` with a double-click, or with their answers in the address:

`index.html?name=Ada&you=Sam&colour=35b6ff&theme=light`

Everything it says in this mode is made up, and it says so. `&orb=1`, `2` or `3` sets the orb's level, and `&motion=on` lets it move on a computer that asks apps to keep still.

## Put it in the app

1. Copy this folder to `<name>/web/`. Keep the original for later updates.
2. Serve `index.html` at `/` and the other files of the folder at `/<file>`. Compare the name with the list of files in the folder. Never build a path from the address.
3. Send these headers with every answer: `Cache-Control: no-cache`, `X-Content-Type-Options: nosniff`, and `Content-Security-Policy: default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`. The page needs nothing more.
4. Every route below checks `Host`, `Origin` and the content type first (`docs/02-architecture.md` section 1).
5. An error is a status of 400 or more with `{"error": "One sentence the person understands."}`. The page shows that sentence.

Times are seconds since 1970. Ids of chats and memories are whole numbers.

## Settings

`GET /api/settings` returns this object. `POST /api/settings` takes only the keys that change, checks every value, saves, and returns the whole object again.

| Key | What |
|---|---|
| `ai_name`, `user_name`, `personality`, `languages` | text |
| `reply_length` | `short`, `normal` or `detailed` |
| `accent` | the colour, as `#rrggbb` |
| `theme` | `dark`, `light` or `auto` |
| `orb_level` | 1, 2 or 3 |
| `motion` | `auto` (follow the computer), `on` or `off` |
| `first_run_done` | false until the person clicks "Got it" |
| `features` | a list of `{"name", "label", "description", "on", "page"}`. `page` is the file with its own page, if it has one. The page switches features with `{"features_off": ["name", ...]}` |

These may be left out:

| Key | What |
|---|---|
| `orb_level_max` | the highest orb level this machine's tier allows. Settings offers no more than that |
| `deep` | false hides the "Deep" button |
| `voice` | true shows the "Speak" button, which posts to `/api/f/voice/toggle` and expects `{"on": true}` or `{"on": false}` |
| `leaves` | what can leave the computer, in a few words ("web pages you ask for"). Without it, the welcome says that nothing does |
| `senses` | a list of `{"name", "label", "note", "on", "active"}` for the microphone, camera and screen. `on` is the switch in Settings (the page sends `{"senses": {"camera": true}}`). `active` is true while it is really in use: that long, the page shows a light and "Camera is on" beside the name. Send `settings.changed` when that starts or stops |
| `more` | settings of your own: a list of `{"title", "fields": [...]}`. See below |
| `start_command` | how to start the AI, shown when it isn't running |
| `build` | changes with every update of the page. After a restart the page reloads itself when it differs |

A field in `more` has a `kind`: `text`, `number` (with `min`, `max`, `step`), `switch` and `choice` (with `options`: `[["value", "Label"], ...]`) read and write the settings key named in `key`. `button` posts to `post` and shows the `result` it gets. `info` only shows a `value`. All have a `label` and may have a `note`:

```json
{"title": "This computer", "fields": [
  {"kind": "number", "key": "ram_keep_free_gb", "label": "Memory to keep free (GB)", "min": 1, "max": 16},
  {"kind": "info", "label": "Model", "value": "qwen3.5:4b"},
  {"kind": "button", "label": "Backup", "note": "Last one: never", "button": "Back up now", "post": "/api/backup"}
]}
```

## Chat

`POST /api/chat` with `{"message", "chat_id", "deep", "stream", "test"}`. `chat_id` is null for a new chat. With `"stream": true` the answer is a `text/event-stream`, one JSON object per `data:` line:

```
data: {"type": "chat", "chat_id": 7}
data: {"type": "trace", "text": "reading your notes"}
data: {"type": "token", "text": "The light reactions"}
data: {"type": "token", "text": " split water."}
data: {"type": "done", "chat_id": 7, "reply": "The light reactions split water.", "sources": ["Photosynthesis.md"], "card": null}
```

- `trace` says what is happening in words the person knows, not the name of a tool.
- `sources` are shown under the answer, so the text doesn't have to repeat them.
- A card (below) comes as `{"type": "card", "card": {...}}`, and again in `done`.
- Without `"stream": true`, the answer is the `done` object alone. Tests use that.
- When the page closes the stream (Stop, Esc), stop the model and keep what was said so far.
- `"test": true` marks a test. The same code runs, but whatever it saves is tagged as a test: the person never sees it in chats, memories or pages, other test messages do, and it is gone at the next start (`docs/02-architecture.md`, lesson 6). The activity log keeps it, marked `test`. The page sends it when `?test=1` is in the address.

The page writes paragraphs, lists, `#` headings, `**bold**`, `` `code` `` and code blocks. Anything else, links too, stays plain text.

| Route | Answer |
|---|---|
| `GET /api/chats?q=&deleted=0` | `[{"id", "title", "created"}]`, newest first. `q` searches titles and messages, `deleted=1` lists the deleted ones |
| `GET /api/chats/7` | `[{"role": "user" or "assistant", "text", "trace", "sources"}]`, oldest first |
| `DELETE /api/chats/7`, `POST /api/chats/7/restore` | `{"ok": true}`. Deleting only hides a chat, so it can come back |
| `GET /api/memories?q=` | `[{"id", "text", "created", "source"}]` |
| `POST /api/memories/3` with `{"text"}` | the changed memory. The new words go through the same checks as `remember` (empty or a password: an error, and the old words stay), and their embedding is made again |
| `DELETE /api/memories/3` | `{"ok": true}` |
| `POST /api/memories/forget-all` | `{"card": {...}}`. It never deletes without the yes |
| `GET /api/audit` | `[{"time", "text", "tool", "result", "approved_by", "test"}]`, newest first. `text` is one plain sentence ("Saved a note"). `approved_by` is `auto`, `person` or `-` |
| `GET /api/firstrun` | `{"examples": [three things to try], "problems": [{"text", "fix"}]}`. `problems` are the warnings of the self-check in plain words |
| `POST /api/kill` | `{"stopped": 1}`. Stops every answer, tool and waiting card |
| `POST /api/quit` | `{"ok": true}`, then the server ends |
| `POST /api/f/<feature>/<action>` | whatever the feature's own page needs |

## The yes/no card

Every `outward` and `destructive` action waits for one (`docs/03-safety.md`):

```json
{"card_id": "5f1c...", "risk": "outward", "title": "Send this message?", "yes": "Send", "expires_in": 120,
 "details": [{"label": "To", "value": "Priya"}, {"label": "Message", "value": "Hi Priya, I'm running late."}]}
```

- `details` shows everything that will happen: to whom, and the full text. For a simple action, send one sentence as `preview` instead.
- `yes` names the action on the button. `Cancel` always has the focus, and a `destructive` card looks different.
- `GET /api/confirm` returns the waiting cards, with the seconds that are left in `expires_in`.
- `POST /api/confirm` with `{"card_id", "allow"}` returns `{"result": "One sentence about what happened."}`. A card works once. An old or unknown one does nothing and says so.
- The server keeps the arguments and runs exactly what the card showed. It never takes them from the page.

## The live line

`GET /events` is a `text/event-stream` that stays open. Send `hello` first, and a comment line (`: keep-alive`) every 15 seconds. Each event is `{"type", "data"}`:

| Type | Data | The page then |
|---|---|---|
| `hello` | `{}` | knows the server is there. After a restart it loads the settings again |
| `orb.state` | `{"state"}`: `idle`, `listening`, `thinking`, `speaking`, `error` | moves the orb and shows the word beside the name |
| `voice.level` | `{"level"}` from 0 to 1, about 20 times a second | lets the orb follow the voice |
| `settings.changed` | `{}` | loads the settings again |
| `confirm.ask`, `confirm.done` | the card, `{"card_id"}` | opens or closes the card |
| `chat.changed` | `{"chat_id"}` | shows a chat that went on elsewhere (voice, phone) |
| `power.battery` | `{"on_battery"}` | runs the orb one level calmer |
| `alert` | `{"text"}` | shows a short message |

## A page for a feature

One file in `<name>/web/`, named in the feature's `page`. The helpers keep it looking like the rest:

```js
App.page("notes", "Notes", async (box, { api, el, row, empty, button, toast, reload }) => {
  const line = el("input", { type: "text", placeholder: "A new note", "aria-label": "A new note" });
  const save = async () => { if (line.value.trim()) { await api("/api/f/notes/add", { text: line.value }); toast("Saved."); reload(); } };
  const remove = note => button("Delete", async () => { await api("/api/f/notes/delete", { id: note.id }); reload(); });
  const { notes } = await api("/api/f/notes/list", {});
  box.append(el("div", { className: "tools" }, line, button("Save", save, "lit")),
    notes.length ? el("div", { className: "rows" }, notes.map(n => row(n.text, n.when, remove(n)))) : empty("No notes yet."));
});
```

- Use `el(...)` with `textContent`. Never `innerHTML`: a note or a web page could contain HTML.
- `App.on("type", data => { ... })` hears an event of your own from the live line.
- Colours come from `var(--accent)`, `var(--text)`, `var(--soft)` and `var(--line)`, so both themes work. `class="lit"` gives a surface the edge that catches the orb's light.

## The orb elsewhere

`orb.js` works alone, for example in the phone app or a small desktop window. Its first lines show how. `Orb.mark(name, colour, size)` returns the small icon as a canvas, and "Save picture" in Settings gives a large one: use them for the app icon and the shortcut.

## Check it

With the server running: `python check_api.py <port>`. It asks for everything above, tries what another website would try, and sends one short test message to the model. Every line must say `ok`.
