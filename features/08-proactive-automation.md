# Proactive help and automation

## Proactive alerts
- **What:** the AI speaks up when something matters (a watch fired, a long job finished, the battery is low during a render), without being asked.
- **Build:** rules that subscribe to events and decide: ignore, a quiet toast, a toast with a sound, the phone, or a phone call (urgent). Each alert has a key, so the same thing isn't repeated; quiet hours; a daily cap on non-urgent ones.
- **Done when:** a finished job raises one toast; the same event again within the cooldown raises nothing.

## Routines: "when this happens, do that"
- **What:** made just by saying it: "when I connect my headphones, open Spotify", "every Friday at 6 PM, back up my project folder".
- **Build:** the fast model turns the sentence into a trigger (time, event, app opened, device connected, location from the phone) plus actions (existing tools). **Read it back and ask before saving.** A Routines page lists, pauses and deletes them.
- **Safety:** actions above `local_write` still ask when they run, unless the person allowed that action for that routine.
- **Done when:** a spoken routine is read back, saved after yes, and fires on its trigger.

## Reminders that stay private
- **What:** "remind me at 7 to call the bank", at a time or a place (with the phone).
- **Build:** a scheduler job; the alert says "Reminder" and the time, and the note shows only inside the app (`docs/03-safety.md`); snooze; optionally ring as a call for important ones.
- **Done when:** a reminder fires on time and no notification shows its text.

## Learns habits, offers help (with Undo)
- **What:** notices patterns ("opens the code editor around 9 PM on weekdays") and offers to do it; after the person accepts a few times, it does it by itself with an Undo.
- **Build:** log app opens (name and time only); find repeats by day and hour band; a trust ladder: offer, then do with Undo after N accepts; a switch to turn it off; ignore messages marked `test`.
- **Done when:** after a simulated week of logs, the right offer appears at the right time, and Undo closes what it opened.

## Focus sessions
- **What:** "focus for 45 minutes": quiet notifications, gentle nudges if distracting apps open, and a summary of where the time went.
- **Build:** a timer, a do-not-disturb switch, a distracting-apps list (the person's), a nudge at most every 10 minutes, and a daily time summary from app-use logs.
- **Done when:** a session blocks non-urgent alerts and ends with a summary.

## Day planner
- **What:** plans the day from the person's goals, fixed events and real habits ("you usually focus best 9 to 11").
- **Build:** goals and tasks from notes; fixed events from the calendar (if connected); habits from app-use logs; the deep model makes a plan with time blocks; the person edits and accepts.
- **Done when:** a list of 5 tasks becomes a plan that respects the fixed events.

## Works while the person sleeps
- **What:** "tonight, research the best laptops under 80k and draft a comparison": done overnight, with a report in the morning.
- **Build:** a night queue that runs only when the computer is idle and plugged in; each task's result goes into a morning report.
- **Safety:** night tasks are read and draft only; nothing outward runs overnight.
- **Done when:** a queued task's result is in the morning report.

## Early warnings
- **What:** spots problems early, across what it can see: disk nearly full, a deadline with no progress, a bill due, backups failing. Each comes with a suggested fix.
- **Build:** a daily job of checks; each warning has a severity and one suggested action.
- **Done when:** a nearly full test disk produces one warning with a fix.

## Ready for a day offline
- **What:** sees an offline day coming (travel in the calendar, or the person says so) and prepares: offline pack, phone sync, charged devices reminder.
- **Build:** a checklist job; see "Offline pack" in `03-knowledge-study.md`.
- **Done when:** "I'm travelling tomorrow" gives a checklist with what is ready and what isn't.
