# Hardware add-ons (optional)

For people with an ESP32-S3 board (a few dollars) and a USB cable. Build with Arduino-ESP32 (https://github.com/espressif/arduino-esp32) or ESP-IDF. Ask before flashing.

Rules for every board:

- **Signed messages only.** Board and computer share a secret key; every UDP packet carries an HMAC and a counter, so nobody else on the Wi-Fi can fake or replay one. The key lives in a file that is never committed (add it to `.gitignore`).
- One firmware can carry several of the jobs below. Keep each as its own module in the firmware.
- The computer side is a normal feature module that listens on one local UDP port.

## Desk heartbeat
- **What:** a small always-on device on the desk that shows the AI's state (an LED or a small screen) and notices when the computer stops answering.
- **Build:** the computer sends a signed heartbeat every few seconds; the board shows the state and logs missing heartbeats.
- **Done when:** stopping the AI turns the board's light to "offline" within 15 s.

## Why did the computer turn off?
- **What:** when the computer shuts down or crashes, the board records the time and the last state it heard (charging, temperature, last app), so the person can see why later.
- **Build:** the board keeps the last heartbeats in memory, and on loss saves them to flash with the time; the computer reads the record on the next start and explains it in plain words (with the system event log).
- **Done when:** after a forced power-off, the next start shows the time and the last known state.

## Desk buttons
- **What:** real buttons on the desk: hold to talk, mute the microphone, and stop everything.
- **Build:** each press is one signed packet, and the computer answers it with the same actions as the app's own buttons. The board's light shows the real microphone state the computer reports back, never a guess.
- **Safety:** the buttons can start listening, mute and stop, nothing more. A press never confirms an action that needs a yes.
- **Done when:** the stop button ends a running answer within 1 s, the light changes only after the microphone is really off, and an unsigned packet does nothing.

## Presence radar (experimental)
- **What:** senses movement in the room from changes in the Wi-Fi signal, with no camera.
- **Build:** ESP32 channel-state information (CSI) between the board and the router; a simple movement score; publishes `presence.changed` to the computer.
- **Done when:** walking in the room changes the score clearly compared with an empty room.

## The board as a USB keyboard and mouse
- **What:** the board plugs into the person's own computer as a USB keyboard and mouse, so the AI can type and click even where software input is blocked (lock screens, some games), or the phone can drive it as a remote.
- **Build:** the ESP32-S3's native USB HID; commands arrive as signed packets; a physical button on the board disables it.
- **Safety:** only on the person's own computer; every command is logged; it never types stored passwords.
- **Done when:** a signed "type hello" command types it, and an unsigned one is ignored.

## Phone as a mouse through the board (idea)
- **What:** the phone's motion sensors move the pointer, through the board, for presentations.
- **Build:** phone sensors to the board over Bluetooth LE, then the board's USB mouse.
- **Done when:** tilting the phone moves the pointer smoothly.

## Room sensing with the speaker and mic (experimental)
- **What:** senses whether someone is near by playing a quiet ultrasonic tone and listening for its echo.
- **Build:** play an 18 to 20 kHz tone, measure the echo's change; many laptop microphones filter ultrasound, so the feature must test the hardware first and refuse to run if the echo is too weak.
- **Done when:** on supported hardware, a hand moving near the laptop changes the score; on unsupported hardware, the self-check says why it's off.
