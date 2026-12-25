# Feature blueprints

Each file holds blueprints for one area. Every blueprint has **What**, **Build** and **Done when** (the test). **Needs** says what it needs beyond the core (no Needs line: only the core), and a blueprint that uses the internet says "(network)" there. **Safety** lines appear where there is a special risk. Build the core and put the ready app page on it first (`AGENTS.md`, stages 4 and 5), then pick from here.

| File | Area |
|---|---|
| `01-conversation-memory.md` | chat, persona, exact maths, visible memory, attachments, quick notes, clipboard actions, people notes, decision journal, daily brief, tone |
| `02-voice.md` | push to talk, wake word, clap, live conversation, talk mode, owner's voice, live subtitles, silent commands, hands-free calls |
| `03-knowledge-study.md` | knowledge folders, one-question search, video notes, lecture recorder, study guides, exam mode, mock interview, presentations, meeting notes, fact-check, coaching, offline pack, knowledge map |
| `04-files-apps.md` | find files, fast file manager, tidy with Undo, open apps, send to phone, screen timeline, AI in every text box |
| `05-web-research-watch.md` | search and read, news, research team, page and event watches, price hunter, trends, website uptime and health |
| `06-screen-and-computer-control.md` | ask about the screen, screen watch, operator, missions, vision-based control, teach by showing, mini apps, game mode |
| `07-camera-gestures-presence.md` | hand gestures, eye gaze, "what's this?", holographic mode, spatial desktop, privacy screen, room presence, camera effects, 3D capture |
| `08-proactive-automation.md` | proactive alerts, routines, private reminders, habit learning, focus, day planner, overnight work, early warnings, offline-day prep |
| `09-phone-companion.md` | pairing, shared chats, phone wake word, calls and alerts, find my phone, screens both ways, command deck, notifications, and about 15 more |
| `10-communication.md` | mail, messages, drafts in their style, group digests, meeting participant, other agents (MCP, A2A), connectors |
| `11-create-and-build.md` | social posts, short videos, audience test, proof of authorship, prototypes, web apps, coding helper, devlogs, opportunities, ideas, best-of-several, debate, agent team |
| `12-security-privacy.md` | guard mode, scam check, home network, computer check, silent SOS, offline relay, own home devices, backups, self-test, self-healing |
| `13-self-improvement.md` | use log, self-grading, yardstick, tool drill, mixed-language data, fine-tuning, small experts, experiments, self-written skills, learning a craft |
| `14-hardware-addons.md` | desk heartbeat, power-off reasons, desk buttons, Wi-Fi presence, USB keyboard and mouse, phone as mouse, ultrasonic sensing |

## Good first waves by goal

| Goal | Wave 2 | Wave 3 |
|---|---|---|
| Studying | knowledge folders, exact maths, video notes | study guides, exam mode, lecture recorder |
| Office work | mail helper (network), knowledge folders, find files | meeting notes, day planner, drafts in their style |
| Coding and building | coding helper, knowledge folders, screen questions | operator, connectors, agent team |
| Creating content | social post helper, short video maker | audience test, proof of authorship, trends |
| Run the computer hands-free | push to talk, wake word, open apps | talk mode, hand gestures, operator |
| Home, family and safety | reminders, scam check, guard mode | silent SOS, home network check, phone companion |
| Accessibility | push to talk, live conversation, ask about the screen | talk mode, sound alerts (phone), live subtitles |
| A bit of everything | memory, push to talk, find files | research team (network), routines, proactive alerts, phone companion |

"(network)" needs an internet connection: leave it out for a fully offline build.
