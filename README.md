![Build your own AI. Read AGENTS.md and build my local AI.](docs/banner.jpg)

# PHOSENA: build your own local AI with your coding agent

This isn't an app you download and run. It's a complete blueprint that your coding agent reads and then builds **your own** personal AI from, on **your own** computer:

- with the name **you** choose
- for what **you** want it to do
- sized to **your** hardware: the right models, voice and animations for your machine
- running locally: your chats, files and voice stay on your computer

![The app page: a blue glass orb above the words Good morning, Sam. Below it six more orbs in other colours, one for each name.](docs/app.jpg)

Its face is ready: a finished app page with a glass orb. The glass is cut from the name you choose, so your AI's orb is its own. See yours now, before anything is built: get this repo, double-click `starter-app/index.html` and type a name.

## How to use it

1. Get a coding agent that can run commands on your computer: Claude Code, Codex, Antigravity, OpenCode, Gemini CLI, Cursor, or similar.
2. Get this repo, then open its folder in that agent:

   ```
   git clone https://github.com/phosena/phosena
   ```

   No git? Press the green **Code** button on GitHub, then **Download ZIP**, and unzip it.
3. Say:

```
Read AGENTS.md and build my local AI.
```

Already have a name for it? Add: "Call it Ada."

The agent then:
1. **Asks** what you mainly want it for, what to call it, and how it should look and sound.
2. **Checks your computer** (processor, memory, graphics card, disk, camera, microphone) with a small read-only script.
3. **Recommends a plan** that fits: which models, which features first, how lively the orb is. You change it until it's right.
4. **Builds it step by step**, testing each part on your machine before moving on, and asks before installing or downloading anything big.
5. **Hands over** a guide for your exact build: how to start it, use it, back it up and remove it.

If a session ends halfway, open a new one and say the same thing. The agent keeps its progress in `BUILD_STATE.md` and carries on.

## What you can have

Start with the core: chat, a memory you can see and edit, exact maths, and the app page with your orb. Then add what you need from 144 feature blueprints, in 14 areas:

conversation and memory, voice, knowledge and study, files and apps, web and research, screen and computer control, camera and gestures, proactive help and routines, an Android phone companion, communication, creating and building, security and privacy, self-improvement and training your own small model, and optional hardware add-ons.

See [features/README.md](features/README.md) for the full list.

## Your phone, from anywhere

Your agent can also build a private Android app for your AI: chat and voice answered by your computer, alerts that ring like a call, find my phone, your computer's screen on the phone and the phone as a trackpad, and about 20 more phone features. At home they talk over your Wi-Fi; away from home they meet over Tailscale, a private network between your own devices, with nothing opened to the internet. See [docs/06-phone-and-remote.md](docs/06-phone-and-remote.md).

There is no ready-made app to download, on purpose. Your agent builds the app with your AI's name and orb, and pairs it only with your own computer, so nobody else's phone can talk to your AI. What you do yourself:

1. **Android Studio:** install it from https://developer.android.com/studio. Your agent builds and installs the app from the command line once it is there.
2. **Your phone:** switch on Developer options and USB debugging, plug it in by USB, and tap "Allow" when the phone asks.
3. **Pairing:** scan the QR code your computer app shows, at home on your Wi-Fi.
4. **Away from home (optional), with Tailscale:**
   - Install Tailscale on your computer (https://tailscale.com/download) and on your phone (Play Store).
   - Sign in with the same account on both. Your agent never handles this account.
   - Tell your agent "Tailscale is on". It adds the route and tests it with your phone on mobile data.
   - Leave Tailscale on on both. Your computer must be awake: a sleeping computer can't answer.
   - Android allows one VPN at a time. While another VPN is on, the phone works only at home.

## Make it yours

You name it. Then you teach it: its personality, what it should remember, your own folders of notes and documents, and your way of asking for things. If your computer can, your agent can also train a small model of your own on your approved examples, and keeps it only if it scores better than the one it started from. See [docs/07-make-it-yours.md](docs/07-make-it-yours.md).

## What it needs

- Windows 10 or 11, macOS 14 or newer (Apple Silicon is best) or Linux
- 8 GB of RAM at the very least; 16 GB and a graphics card with 4 GB+ is much better
- 10 to 30 GB of free disk for models, depending on the plan
- a coding agent (any of the ones above)

It works on modest machines too. The agent picks smaller models and a calmer orb, and tells you honestly what will be slow.

**What has been tested:** coding agents built the core from scratch four times on Windows 11. The app page was then checked with one of those AIs behind it, in Chrome and Edge. The macOS and Linux parts follow the official documentation, and the hardware check was tested on simulated Macs and Linux computers, not on real ones yet. If something breaks there, please open an issue.

## Safety

The blueprint makes the agent build these rules into the code: it asks before anything that sends, posts, deletes or pays; web pages and files can't give it orders; the camera, microphone and screen stay off until you switch them on; there's a kill switch and a log of every action; and nothing leaves your computer unless you allow web reading. See [docs/03-safety.md](docs/03-safety.md).

## The files

| | |
|---|---|
| [AGENTS.md](AGENTS.md) | the playbook the agent follows |
| [starter-app/](starter-app) | the finished app page with the glass orb, and what the server behind it must answer |
| [docs/](docs) | hardware tiers, architecture, safety, the app page and orb, quality, the phone app and Tailscale, teaching and training |
| [features/](features) | the feature blueprints |
| [scripts/](scripts) | the read-only hardware check |
| [templates/](templates) | the progress file, the user-guide outline, the evaluation set and runner, and the offline test guard |

## Licence

MIT, see [LICENSE](LICENSE). The font of the app page, Schibsted Grotesk, comes with [its own](starter-app/type-licence.txt) (SIL Open Font License). The models and libraries your agent installs have their own licences too; the agent tells you when one needs your attention.

**Use at your own risk.** You and your coding agent build and run your AI on your own computer. You decide what it is allowed to do, and you are responsible for how you use it and what you build from this kit. The kit comes as it is, with no warranty, and its authors are not liable for any damage or loss (the full wording is in [LICENSE](LICENSE)).

**Names and logos.** The licence covers the files in this repo, nothing more. It gives no right to the names PHOSENA or Helio, their logos, the PHOSENA orb artwork, or the look of phosena.in and its posts. They stay with their owner, and using them without written permission is strictly prohibited. This means you may not:

- name your AI, app, product, company, account or domain PHOSENA or Helio, or anything that could be mistaken for them;
- use their logos or artwork in your app, posts, videos or ads;
- say or suggest that your build is made, checked, supported or endorsed by PHOSENA or Helio.

You may say, in plain words, that you built it with the PHOSENA kit. Give your AI your own name: the orb is cut from that name, so it's yours anyway.

Site: [phosena.in](https://phosena.in)
