# Knowledge, study and work documents

## Knowledge folders
- **What:** the person picks folders; the AI answers from them with sources.
- **Build:** index (`docs/02-architecture.md` section 5): convert, chunk, embed, hybrid search, re-index on change. Answers name the file, and the page where the format has pages (PDF, Word, slides; not `.txt` or `.md`).
- **Done when:** a question about a document in the folder gets the right answer with the right file, and the right page for a PDF.

## One question, every source
- **What:** one question searches memory, notes, knowledge folders, chats, meeting and lecture notes, and (if allowed) the web, and gives one answer with numbered sources.
- **Needs:** the core and knowledge folders; the web part needs the internet (network, optional).
- **Build:** run each search in parallel, merge the top results, let the deep model write the answer with citations, and show which sources had nothing.
- **Done when:** a question whose answer is in a past chat and a document cites both.

## Video notes
- **What:** "make notes from this video" for a lecture or tutorial link.
- **Needs:** the internet to get the transcript or audio (network); speech to text if a video has no captions.
- **Build:** get the transcript through the web reader (captions, or download the audio and transcribe); the deep model writes structured notes with timestamps.
- **Done when:** a 20-minute video gives notes with section headings and clickable timestamps.

## Lecture and class recorder
- **What:** record a class (on the laptop, or on the phone app) and get notes afterwards.
- **Build:** record in 5-minute pieces (so nothing is lost on a crash); transcribe; the deep model writes notes, key terms and likely exam questions; an optional dense one-page summary sheet.
- **Safety:** remind the person that some places need permission to record.
- **Done when:** a 30-minute recording becomes notes plus a summary page.

## Study guide from notes and papers
- **What:** photos of handwritten notes plus PDFs in, one clean study-guide PDF out; or "answer this question paper" from the person's own material.
- **Build:** OCR photos; parse question papers in code (question numbers, marks) before the model sees them; the deep model answers each question from the person's notes with references; render to PDF (HTML to PDF with a print stylesheet).
- **Done when:** a 5-question paper gives a PDF with every question answered and the source page for each.

## Exam mode
- **What:** subjects, past papers, practice questions, scores over time, weak topics.
- **Build:** a subjects table; generate practice questions from the person's material; mark answers (the deep model with a rubric); chart scores.
- **Done when:** a practice set of 10 questions is marked, and weak topics are listed.

## Mock interview
- **What:** a realistic interview by video call with an AI interviewer; a scored report after.
- **Needs:** a webcam and microphone; tier 2+.
- **Build:** the person enters the role and a job description; the deep model writes a question plan; live conversation mode runs it (follow-up questions when answers are thin); the report scores each answer against a rubric, with quotes and better example answers.
- **Done when:** a 10-minute interview runs end to end and the report quotes the person's actual answers.

## Presentations with a teleprompter
- **What:** "make a presentation on <topic>": first the speech, then slides that follow it; the speech can scroll on the phone as a teleprompter.
- **Build:** the deep model writes the talk; slides are built from it (python-pptx, or HTML slides); a teleprompter page scrolls at the speaking speed and pauses when the person pauses (VAD).
- **Done when:** a 5-minute talk gives a matching deck and a working teleprompter page.

## Meeting notes
- **What:** notes, decisions and action items from a Meet/Zoom/Teams call on the computer.
- **Build:** capture system audio and the mic; transcribe with speaker labels (WhisperX + pyannote); the deep model writes the notes.
- **Safety:** consent (`docs/03-safety.md` section 6); a visible "recording" indicator.
- **Done when:** a 15-minute call gives notes with correct action items and who owns each.

## Fact-check what's on screen
- **What:** "is this true?" about the page or video being viewed.
- **Needs:** the internet (network) and the web reader.
- **Build:** read the page (or transcript), pull out the main claims, check each through the web reader against several sources, and give a verdict per claim with links.
- **Done when:** a page with one wrong claim gets that claim marked, with sources.

## Coach while working (opt-in)
- **What:** notices slow ways of doing things ("there's a shortcut for that") and offers short quizzes on what the person is learning.
- **Build:** watches app switches and repeated actions (only while on); a list of known tips per app; at most a few tips a day.
- **Done when:** a repeated manual action triggers one helpful tip, and "coach off" stops all tips.

## Offline pack
- **What:** before a trip or a day without internet, it gets ready: downloads an offline encyclopaedia, saves the pages and notes the person will need, checks the reminders.
- **Build:** Kiwix (https://github.com/kiwix/kiwix-tools) for offline Wikipedia (ask before the large download); a checklist of what's cached.
- **Done when:** with Wi-Fi off, a general-knowledge question is answered from the offline pack.

## Knowledge map
- **What:** what the AI knows about the person's work and interests, as an explorable 3D graph.
- **Build:** nodes from memories, notes and documents, grouped by topic (embeddings plus clustering); three.js force graph; click a node to see the items.
- **Done when:** the map shows clusters and opening a node lists its items.
