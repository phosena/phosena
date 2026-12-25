# The phone app and reaching the AI from anywhere

Read this before building anything from `features/09-phone-companion.md`. It covers how the phone app is built, how the phone and the computer find and trust each other at home and away (with Tailscale), how the app survives in the background, and the order to build it in.

The computer stays the brain. The phone is a remote control with a few abilities of its own: chat and voice answered by the computer's models, alerts and calls, find my phone, screens both ways, and the rest of the phone blueprints.

## 1. What the person needs, and what only they can do

| Needed | Who does it |
|---|---|
| An Android phone (Android 8 or newer; 10+ is better) | the person |
| Android Studio with its SDK and a JDK (the agent can run the build from the command line once these are installed) | the person installs, the agent checks |
| Developer options and USB debugging on the phone, and accepting the "Allow USB debugging?" prompt | the person, on the phone |
| Tailscale on both devices, signed in to the same account (only for use away from home) | the person signs in; the agent never handles the account |
| A firewall rule that lets the phone reach the AI's port (needs administrator rights) | the agent writes the command, the person approves it |

The agent builds with Gradle (`./gradlew assembleDebug`, or `gradlew.bat` on Windows) and installs with `adb install -r app/build/outputs/apk/debug/app-debug.apk`. The app is installed directly, not through an app store, so it is the person's private app.

**iPhone:** a native app is possible (SwiftUI), but iOS stops background connections, so live alerts, calls and the wake word won't work the same. For an iPhone, offer the app's web page over Tailscale, added to the home screen, and say clearly what it can't do.

## 2. The app's shape

- **Kotlin with Jetpack Compose**, one activity, a few screens: Chat, Alerts, Devices (pairing), Settings, and one screen per phone feature that needs one.
- **Modules:** `link` (pairing, addresses, TLS, the live line), `chat`, `voice`, `alerts` (the foreground service), `features/` (one package per phone feature), `settings`.
- The phone app uses the same name, colour and orb as the computer app. `starter-app/orb.js` works alone: show it in a small `WebView` with the same name, at a level lower than the computer's, and the phone has the same glass. `Orb.mark()` gives the app icon.
- **Ask for permissions only when a feature needs them**, with one line saying why: microphone (voice, wake word), notifications (alerts), full-screen intents (calls), overlay or accessibility (only for the phone operator), camera (scan anything).
- Store the pairing secret and device token with the Android Keystore, never in plain preferences.

## 3. Pairing at home

1. The computer app shows a QR code holding: the AI's addresses (home address and Tailscale address, if any), its port, a one-time code that expires in 5 minutes, and the SHA-256 fingerprint of its certificate.
2. The phone scans it, connects over TLS, checks that the certificate matches the fingerprint (pinning), and sends the one-time code.
3. The computer gives the phone its own **device token** and lists it under Settings, Devices, where it can be renamed or **revoked** (for a lost phone).
4. Every request after that carries the device token. Requests without a valid one are refused and logged.

- The computer uses a self-signed certificate made at first start and kept in the data folder. Pinning makes it safe: a stranger on the same Wi-Fi can't pretend to be the computer.
- The server listens on the home network and Tailscale only for phone requests: a second listener bound to the computer's exact home address and its Tailscale address (one socket each, rebound when the home address changes), never `0.0.0.0`, and it accepts only requests with a valid device token. The local app page stays on 127.0.0.1. Never open a port on the router.
- The home and Tailscale addresses are the person's network details: keep them in the data folder, never in shared files, logs you post, screenshots or public material.
- **Finding the computer at home:** a small UDP broadcast on the home network, or the saved home address. Home addresses change, so try discovery when the saved one fails.
- **Firewall (Windows):** the phone can't connect until a rule allows the AI's port. Offer a rule for the Private profile only (and the Tailscale adapter), for example `New-NetFirewallRule -DisplayName "<Name>" -Direction Inbound -Protocol TCP -LocalPort <port> -Profile Private -Action Allow`. It needs administrator rights, so show it and let the person run or approve it. Check that the home Wi-Fi is set to Private, not Public.
- **Done when:** the phone pairs by QR, reconnects after both restart, a phone with a revoked token is refused, and a fake server with another certificate is refused.

## 4. Away from home: Tailscale

Tailscale (https://tailscale.com) puts the phone and the computer on a private network of their own, so the phone reaches the computer from mobile data or another Wi-Fi with nothing opened to the internet.

1. The person installs Tailscale on the computer (https://tailscale.com/download) and on the phone (Play Store), and signs in with the same account on both. Leave the sign-in to them.
2. The agent reads the computer's Tailscale address with `tailscale ip -4` (a `100.x.y.z` address), or its name from `tailscale status --json` (MagicDNS, like `<computer>.<tailnet>.ts.net`), and adds it to the pairing QR. Re-pair, or let the app fetch the new address over the home link.
3. The phone tries addresses in order: the home address first (fastest), then the Tailscale address. It remembers which worked and switches when the network changes.
4. The same certificate pinning and device token apply over Tailscale. Tailscale is the road; the AI's own checks are the lock.

- **Never use Tailscale Funnel** for this: it publishes the port to the whole internet.
- Android allows only one VPN at a time. If the person uses another VPN, the Tailscale route won't work while it is on; say so in the app.
- Add to the self-check: `ok Tailscale up, address 100.x.y.z` or `warn Tailscale not running: the phone works only at home`.
- **Reaching the computer when it sleeps:** the phone can't wake a sleeping computer over Tailscale. If the person wants it reachable all the time, tell them how to set "sleep when plugged in" to never and what that costs in power. Don't change power or lock settings yourself.
- **Done when:** with Wi-Fi off on the phone (mobile data only), a chat message gets a streamed answer from the computer, and the app shows which route it used.

## 5. Staying alive in the background

Android stops background apps to save battery, and some phone makers stop them harder. The live line for alerts must survive.

- **A foreground service** with a quiet, permanent notification ("<Name> connected"). Android 14+ needs a declared type: `specialUse` for the live line (describe the use in the `PROPERTY_SPECIAL_USE_FGS_SUBTYPE` manifest property), `microphone` for the wake word (start it while the app is on screen; Android won't let a microphone service start from the background). Don't use `dataSync` for an always-on line: on Android 15 it is limited to 6 hours a day.
- **Battery optimisation:** ask the person to allow the app to run in the background (`ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, fine for an app installed directly). Some makers (Xiaomi, vivo, Oppo, OnePlus, Samsung and others) add their own switches ("Autostart", "Allow background activity"). Show the steps for their phone; https://dontkillmyapp.com lists them by maker.
- **The live line:** Server-Sent Events or long-poll from the service, a heartbeat every 30 to 60 s (it also carries battery, charging and network), and reconnect with back-off (2 s, 5 s, 15 s, then every 60 s). Restart the service after a reboot (`BOOT_COMPLETED`) if the person allows it.
- **No Google push by default:** Firebase messaging needs a Google project and sends through Google's servers. The live line is enough. If the person wants push anyway, ntfy (https://github.com/binwiederhier/ntfy) can be self-hosted.
- **When the phone is unreachable:** keep urgent alerts for 24 hours and deliver them when it reconnects, mark each alert when the phone collects it, and after a set time offer a second route the person chose (for example an email to themselves). Without this, an alert sent while the phone is away is simply lost.
- **Done when:** with the screen off for 30 minutes, a test alert from the computer arrives within 3 seconds, and after a phone reboot the service comes back by itself.

## 6. Safety for the phone

All of `docs/03-safety.md` applies, plus:

- The phone can ask for anything the computer can do, and the **same confirmation cards** appear on the phone. Destructive and outward actions still need a yes on a screen the person is holding.
- Remote screen and mouse control are off until switched on, show a clear sign on the computer while active, and end with the kill switch.
- Revoking a device ends its connections at once. A lost-phone option revokes it and pauses remote control.
- Alert texts on the lock screen say only that something happened ("Reminder from <Name>"), never private content, unless the person chooses otherwise.
- Phone data the AI reads (notifications, screen, location) stays on the person's own devices and follows the same "untrusted content" rule as web pages.

## 7. Build order

Build in steps A to E (the phone's own order, separate from the feature waves), testing each on the real phone (the emulator is fine for screens, but not for background behaviour):

| Step | Blueprints from `features/09-phone-companion.md` |
|---|---|
| A | Link and pairing, the phone uses the computer's brain (chat), Tailscale route |
| B | Live alerts and calls, find my phone, shared chats |
| C | Voice on the phone, wake word on the phone, command deck |
| D | Screens both ways and the phone as a trackpad, notification helper, scan anything |
| E | Anything else from the phone blueprints the person wants |

Record the phone model, Android version, maker battery settings done and the Tailscale state in `BUILD_STATE.md`. Add a "Phone" section to `USER_GUIDE.md`: how to pair, how to re-pair after changing Wi-Fi, how to revoke a lost phone, and the battery settings for their phone.
