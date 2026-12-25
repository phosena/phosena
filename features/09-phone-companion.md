# The phone companion (Android)

Read `docs/06-phone-and-remote.md` first (pairing, Tailscale, staying alive in the background, safety, build order), then build features one at a time. The phone app is Kotlin (Jetpack Compose), built with Android Studio. Keep heavy models on the laptop; the phone is a thin client with a few on-phone abilities.

## Link and pairing
- **What:** the phone pairs with the laptop once, then finds it at home and (if set up) from anywhere.
- **Build:** a QR code with the address, a one-time code and the certificate fingerprint; TLS with certificate pinning; UDP discovery on the home Wi-Fi; Tailscale (https://github.com/tailscale/tailscale) for away from home; a heartbeat every 30 to 60 s, which also carries the phone's battery, charging state and network.
- **Done when:** pairing works by QR; the phone reconnects after both restart; a fake laptop with another certificate is refused.

## Shared chats
- **What:** the same conversations on the phone and the laptop.
- **Build:** two-way sync with timestamps and soft deletes; ask before syncing a large batch of deletions; keep a backup before every sync that removes more than a few items.
- **Done when:** a chat started on one device continues on the other; a 50-chat deletion asks first.

## The phone uses the laptop's brain
- **What:** chat and voice on the phone, answered by the laptop's models.
- **Build:** the phone sends messages over the link and streams the reply; it shows "laptop offline" when it can't reach it.
- **Done when:** a voice question on the phone gets a spoken answer from the laptop's model.

## Wake word on the phone
- **What:** "Hey <name>" on the phone, always on if the person wants it.
- **Build:** a foreground service with a small wake-word model (openWakeWord ONNX, or sherpa-onnx keyword spotting); battery-aware (pause when the battery is low or in game mode).
- **Done when:** wake works with the screen off and costs under about 3% battery an hour.

## Live alerts and calls from the laptop
- **What:** the laptop's alerts reach the phone at once; urgent ones ring like a call, even on silent if the person allows it; a missed one becomes a voicemail in the app.
- **Build:** a live event connection (long-poll or SSE) from a foreground service; a full-screen call screen with Accept (the AI speaks the message) and Decline.
- **Done when:** a test call from the laptop rings the phone within 3 s, and a declined one shows up as voicemail.

## Find my phone, both ways
- **What:** "find my phone" rings it loudly, even on silent; the phone can ring the laptop too.
- **Build:** an event that plays an alarm at full volume until stopped; the reverse plays a sound on the laptop.
- **Done when:** both directions ring within 3 s and stop on "stop".

## Phone screen on the laptop, laptop screen on the phone
- **What:** see and control the phone in a window on the laptop; see the laptop's screen on the phone and use the phone as a trackpad.
- **Build:** phone to laptop: scrcpy (https://github.com/Genymobile/scrcpy) over USB or Wi-Fi debugging. Laptop to phone: capture the screen (DXcam), send compressed frames over the link at 15 to 30 fps; touch events move the laptop's pointer (relative trackpad mode and direct touch mode).
- **Done when:** both directions show a live picture, and taps and drags control the other device.

## Command deck
- **What:** big buttons on the phone for the laptop: lock, mute, volume, media keys, game mode, guard mode.
- **Build:** fixed actions over the link, each mapped to a laptop tool.
- **Done when:** each button works within 1 s.

## Notification helper
- **What:** holds non-urgent notifications and gives an hourly summary; urgent ones (calls, chosen people) still come through.
- **Build:** a NotificationListenerService; rules per app and person; snooze until the next summary; the summary as one quiet notification.
- **Safety:** notification text stays on the phone unless the person asks to see it on the laptop.
- **Done when:** a held notification appears in the next summary, and a chosen person's message comes through at once.

## Charge-time jobs
- **What:** heavy phone jobs (cleaning caches, syncing big files, updating the offline pack) only run while charging and idle.
- **Build:** JobScheduler or WorkManager with "charging" and "idle" conditions.
- **Done when:** a test job runs only when plugged in.

## Knock and flick gestures
- **What:** a double knock on the back of the phone opens the assistant; a flick toward the laptop sends the current screen or clipboard there.
- **Build:** accelerometer peaks for the knock (two sharp spikes 120 to 550 ms apart, still before); gyroscope speed for the flick; a switch for each; never in game mode.
- **Done when:** 8 of 10 knocks work, and normal handling doesn't trigger them.

## Answers follow the person
- **What:** if the person walks away mid-answer, the answer continues on the phone.
- **Build:** room presence (`07-camera-gestures-presence.md`) plus the phone link; "follow me" also sends the current answer at once.
- **Done when:** with presence "away", the end of an answer arrives on the phone.

## Ask about the phone's screen
- **What:** "what's on my screen?" on the phone: a screenshot, read by the laptop.
- **Build:** the accessibility service's screenshot (Android 11+), held in memory and sent over the link.
- **Done when:** a screenshot question gets the right answer.

## Scan anything
- **What:** photograph a bill, a poster or a business card; it pulls out the details and offers actions (remind before the due date, save the contact).
- **Build:** a camera page, then the laptop's OCR and model, then structured fields with buttons.
- **Done when:** a bill photo gives the amount and due date with a "Remind me" button.

## Money summary on the phone only
- **What:** "how much did I spend on food this month?" from bank and shop text messages.
- **Build:** read only business-sender SMS (with permission); parse amounts, payees and dates on the phone; answer in a phone-only page, never in a chat that syncs.
- **Safety:** this data never leaves the phone.
- **Done when:** a set of sample messages gives the right monthly total.

## Sound alerts
- **What:** hears a doorbell, a smoke alarm, a baby crying or a knock, and alerts the person (useful with headphones on or for the hard of hearing).
- **Build:** a small audio-tagging model on the phone (sherpa-onnx audio tagging); two hits in a row before alerting; a cooldown.
- **Done when:** a played doorbell sound raises one alert.

## Wake-up call, driving mode, walk me home, place reminders
- **What:** four small helpers that use the phone's sensors. Build only the ones the person wants.
- **Wake-up call:** an alarm window; it rings when the phone senses movement (light sleep), at the latest at the end of the window.
- **Driving mode:** detects driving (or a button); silences the phone; optionally sends one fixed auto-reply per contact per trip.
- **Walk me home:** on demand, shares live location with chosen contacts until the person arrives or stops it.
- **Place reminders:** "remind me to buy milk when I reach the shop"; geofences; the note stays private.
- **Build:** exact alarms and the motion sensor for the first two; a foreground service with a visible notification and geofences for the last two. Location is read only while one of them is in use.
- **Done when:** each works in a test (a simulated location for the place ones).

## TV and AC remote
- **What:** controls the TV and the air conditioner from the phone or by voice, if the phone has an IR blaster.
- **Build:** Android ConsumerIrManager; IR codes from IRremoteESP8266 (https://github.com/crankyoldgit/IRremoteESP8266) for the person's brands.
- **Done when:** power and volume work on the person's TV.

## Smart reply drafts
- **What:** for a personal message, a reply draft in the person's style appears in the notification with Send and Edit.
- **Build:** the notification's reply action; the laptop writes the draft; never for group chats; never sends by itself.
- **Done when:** a test message shows a draft, and nothing is sent until Send.

## Phone operator
- **What:** "on my phone, open the settings and turn on battery saver".
- **Build:** the accessibility service reads the screen's node tree; the laptop's models plan and pick the next tap; ask before risky taps (send, buy, delete, permissions).
- **Done when:** a 3-step settings task is done, and a "send" step asks first.

## Pocket brain
- **What:** when the laptop can't be reached, the phone still knows the essentials: profile, recent memories, today's plan, notes.
- **Build:** a nightly small export from the laptop (tens of MB), stored encrypted on the phone; simple answers from it; no big model on the phone.
- **Done when:** with the laptop off, "what's on my plan today" still answers.

## AR labels
- **What:** point the camera at things and labels appear pinned to them; tap for details, scan text, solve a written sum.
- **Build:** camera frames to the laptop's vision model (or a small on-phone detector); pin labels with the rotation sensor; tap for a longer answer.
- **Done when:** labels stay roughly in place while the phone moves.

## Hand-off between devices
- **What:** send the clipboard, a link or the current file between phone and laptop.
- **Build:** share-sheet target on the phone; a "send to phone" action on the laptop.
- **Done when:** a link shared from the phone opens on the laptop.
