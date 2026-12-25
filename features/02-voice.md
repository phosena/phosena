# Voice

## Push to talk and read aloud
- **What:** hold a button or a key, speak, get the answer spoken.
- **Needs:** a microphone. Models from `docs/01-hardware-tiers.md` section 4.
- **Build:** the page has a "Speak" button that calls `/api/f/voice/toggle`, and an orb that follows `voice.level` (`starter-app/API.md`). Record in a worker of the core; voice activity detection (Silero VAD or WebRTC VAD) trims silence; faster-whisper transcribes; the brain answers in short mode; text to speech speaks sentence by sentence as the text streams.
- **Done when:** a spoken question gets a spoken answer that starts within 2 s of the person stopping.

## Wake word
- **What:** "Hey <name>" starts listening, hands free.
- **Needs:** a microphone; the person must switch it on.
- **Build:** openWakeWord in a worker, always listening locally for the phrase only. Train a custom model for the AI's name (its training notebook makes synthetic samples). Play a short sound when it wakes. Tune the threshold on 10 minutes of the person's normal room noise to keep false wakes under one an hour.
- **Safety:** audio before the wake word is never stored or sent anywhere; a visible mic light while armed.
- **Done when:** 9 of 10 wake attempts work from 2 m; a 10-minute TV test gives at most one false wake.

## Clap to wake (optional)
- **What:** two claps open the AI.
- **Build:** a peak detector on the mic level: two sharp peaks 150 to 600 ms apart, with silence before. Let the person tune the sensitivity.
- **Done when:** 8 of 10 double claps work; typing and doors don't trigger it.

## Live conversation
- **What:** a back-and-forth talk with no button presses, replies in about 2 s, and the person can interrupt.
- **Build:** continuous VAD; the end of speech is a pause of 600 to 900 ms; a warm speech-to-text model; streaming text to speech; barge-in (stop playback when the person's voice starts; echo cancellation through the browser's `getUserMedia` constraints or a headset). Keep a small pool of warm text-to-speech workers.
- **Done when:** a 5-turn talk works with interruptions, and each reply starts within about 2 s.

## Talk mode: run the computer by voice
- **What:** while switched on, plain spoken commands work without the wake word: "open Spotify", "scroll down", "next tab".
- **Build:** a fixed command grammar first (fast, no model), then the fast model for anything else; it ends after a set idle time or "stop talk mode".
- **Safety:** risky commands still go through the confirmation card.
- **Done when:** 10 common commands work in a row without the wake word.

## Knows the owner's voice
- **What:** recognises the person's voice, so sensitive commands (unlocking guard mode, reading private notes aloud) only work for them.
- **Build:** a speaker-embedding model (for example from pyannote or SpeechBrain) on 30 to 60 s of their speech; compare each command against it.
- **Safety:** it's a convenience check, not a password. Say so in settings.
- **Done when:** the owner passes 9 of 10; another voice fails 9 of 10.

## Live subtitles and translation
- **What:** subtitles of the computer's own audio (a video, a call) in another language, as an overlay; optionally spoken.
- **Build:** capture system audio (WASAPI loopback on Windows, a virtual device elsewhere), transcribe in 3 to 5 s pieces with faster-whisper, translate with the fast model (or Whisper's built-in translate to English), show in an always-on-top, click-through window.
- **Done when:** a video in one language shows readable subtitles in the other, at most about 4 s behind.

## Silent commands (experimental)
- **What:** mouth a short command without sound ("next", "pause") and the camera reads it.
- **Needs:** a webcam, tier 2+.
- **Build:** MediaPipe face landmarks around the mouth; the person trains 5 to 10 commands with a few examples each; a small classifier on the lip-shape sequence.
- **Safety:** only for low-risk commands; camera light on.
- **Done when:** each trained command works 8 of 10 times for the person.

## Hands-free calls with the AI
- **What:** the person starts a "call" with their AI through earbuds and talks while walking around the room.
- **Build:** live conversation mode routed to the Bluetooth headset; call controls on the headset button where possible.
- **Done when:** a 3-minute call works through earbuds with replies in about 2 s.
