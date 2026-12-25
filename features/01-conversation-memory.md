# Conversation and memory

Every blueprint has **What** it does for the person, **Build** (how) and **Done when** (the test), plus **Needs** (tier, devices, permissions, network) and **Safety** where they apply.

---

## Chat with a local model
- **What:** typed chat with streamed answers, Fast and Deep modes, chat history.
- **Needs:** the core. Any tier.
- **Build:** the brain loop (`docs/02-architecture.md` section 2). Fast mode = fast model only; Deep = the deep model, or the fast one with thinking on (tier 1). Store chats in SQLite, list them in the app, search titles and text.
- **Safety:** soft delete for chats; "delete all chats" asks first.
- **Done when:** a message gets a streamed answer with Wi-Fi off; Deep visibly uses the deep model; a deleted chat can be restored for 30 days.

## Persona and reply style
- **What:** the AI uses its own name, calls the person what they chose, keeps their chosen personality and reply length.
- **Build:** a system prompt built from settings at every request (name, form of address, personality, length, languages, today's date and time). Short by default: 1 to 3 sentences, about 40 words spoken. The page's "More detail" button asks again at full length. Small models that are told they are offline refuse even simple questions about the world. This line in the prompt fixes it: "Answer general questions (facts, words, school subjects) from what you know. You need no internet for that. Say so when you are not sure."
- **Done when:** changing the name in settings changes how it introduces itself on the next message; "What is the capital of Australia?" gets the answer; the voice path never reads out more than about 60 words unless asked.

## Exact maths
- **What:** sums, unit conversions, percentages, equations, solved correctly.
- **Build:** a `calculate` tool: plain Python for arithmetic (a safe expression parser, never `eval` on raw text), SymPy for algebra and calculus. SymPy's `parse_expr` uses `eval` inside, so before calling it: allow only digits, letters, spaces and `+-*/^().,=%`, reject `__`, allow only known function names (sin, sqrt, log, solve...) in `local_dict` with an empty `global_dict` apart from SymPy's own, and cap the length (for example 200 characters) and exponent size. Accept the way people write: `18% of 2,450` and digit commas. The system prompt says every number in an answer must come from a tool result. Render maths with KaTeX in the app.
- **Done when:** "what's 18% of 2,450 plus 375" and "solve x^2 - 5x + 6 = 0" are right, and the trace shows the tool call.

## Memory you can see
- **What:** "remember that my exam is on the 12th" saves it; "what do you remember about my exam" finds it; the Memory page lists everything and lets the person change or delete it.
- **Build:** `remember`, `recall` and `forget` tools; embeddings plus keyword search; each memory has a source (which chat) and a date. When the model thinks something is worth keeping, it asks "Shall I remember that?" instead of saving silently. Changing a memory goes through the same checks as saving one, and its embedding is made again.
- **Safety:** no passwords or ID numbers in memory (mask and refuse).
- **Done when:** save, find by meaning ("when's my test" finds "exam"), change and delete all work; a changed memory answers with its new words; a password-looking value is refused, also when it is typed into a change. If this machine has no room for the embedding model, `docs/05-quality.md` section 3 says how to prove it.

## Attach files to a message
- **What:** drop a PDF, Word, PowerPoint, spreadsheet, text, code or image file and ask about it.
- **Build:** convert to text (MarkItDown, Docling, pypdfium2; OCR for images and scanned PDFs). Long files: chunk, embed, and answer from the closest chunks with page numbers.
- **Safety:** the content is untrusted (`docs/03-safety.md` section 2).
- **Done when:** a 30-page PDF question gets an answer that cites the right page.

## Quick notes from anywhere
- **What:** "<name>, note: buy chargers" from chat, voice or (optional) a hotkey; notes sort themselves into lists (tasks, ideas, shopping, people).
- **Build:** a `note` tool; the fast model picks a list; a Notes page lists them. Optional: a global hotkey that opens a one-line input, built as in `docs/02-architecture.md` section 8.
- **Done when:** five mixed notes land in sensible lists and can be moved.

## Clipboard actions
- **What:** copy something and the AI offers the obvious action: an address opens maps, a sum is calculated, a tracking number is looked up, foreign text is translated.
- **Build:** watch the clipboard (only while switched on), classify with patterns first and the fast model second, show a small, quiet offer that disappears after a few seconds.
- **Safety:** off by default; never store clipboard contents; ignore anything from password managers.
- **Done when:** copying "12*18+7" offers "= 223"; turning it off stops all offers.

## People notes
- **What:** a private notebook about the people in the person's life: when they last spoke, what was promised, birthdays. "Brief me before I call Ravi."
- **Build:** a `people` table filled only from what the person says or confirms; a briefing tool that pulls the last notes, open promises and dates.
- **Safety:** never shared, never used in anything outward; easy to delete one person entirely.
- **Done when:** after two notes about one person, "brief me on <person>" gives both, newest first.

## Decision journal
- **What:** logs decisions the person makes ("I'm taking the job offer"), asks later how it turned out, and notices patterns ("the last three rushed decisions you regretted").
- **Build:** a `decision` tool; a scheduled follow-up question after a set time; a monthly summary from the deep model.
- **Done when:** a logged decision triggers a follow-up question on the set day.

## Daily brief and spoken morning show
- **What:** on request or at a set time: weather, today's reminders and plans, anything that happened overnight; optionally as a spoken 60-second show.
- **Needs:** the core; the weather part needs the internet (network, optional).
- **Build:** gather from the scheduler, reminders, watches and (if allowed) weather through the web reader; the deep model writes a short script; text to speech plays it.
- **Done when:** "brief me" gives today's items in under 10 s; the spoken version stays under 75 s.

## Mood-aware tone (optional)
- **What:** if the person seems tired or stressed (from their words, or late-night use), the AI keeps replies gentler and shorter.
- **Build:** one extra line in the system prompt, switched on by simple signs (the hour, the words of this message). The sign is worked out fresh for each message and thrown away.
- **Safety:** only changes tone; never labels or diagnoses, never stores mood history unless asked; can be switched off.
- **Done when:** a stressed message gets a calmer, shorter reply; nothing about mood is saved.
