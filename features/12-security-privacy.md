# Security and privacy

These protect the person and their own devices. Never turn any of them against someone else's accounts, devices or networks (`docs/03-safety.md` section 8).

## Guard mode while away
- **What:** when the person leaves, the laptop is guarded: it locks (or stays unlocked if the person chose that so the phone can still control it), watches for someone using it, takes a photo of whoever does, and alerts the phone.
- **Build:** arm by voice, the phone or room presence; watch keyboard and mouse activity and the camera; on activity, take one photo, raise an urgent phone alert, and keep a log; disarm only with the owner (voice check, the phone, or a PIN).
- **Safety:** photos stored encrypted and auto-deleted after a set time; tell the person local laws may apply (`docs/03-safety.md` section 6).
- **Done when:** with guard mode on, a key press sends a phone alert with a photo within 10 s.

## Scam check
- **What:** paste or share a message, link or offer and get one clear verdict: SAFE, CAREFUL or SCAM, with the reasons.
- **Needs:** the internet to expand and read links (network); the rules work offline.
- **Build:** rules first (lookalike domains, urgency words, payment requests, short links); the link is expanded and read through the web reader (never opened in the person's browser); the fast model weighs it; show the reasons.
- **Done when:** five known scam samples get SCAM and five normal messages get SAFE.

## Home network check
- **What:** lists the devices on the person's own Wi-Fi and spots new or unknown ones.
- **Build:** only after the person confirms it's their network; ARP table plus a ping sweep of the local subnet; device names from mDNS and vendor prefixes; remember known devices; alert on new ones.
- **Done when:** the scan lists the router, phone and laptop, and a new device raises one alert.

## Computer security check
- **What:** a regular check of the person's own computer: firewall on, updates pending, unknown startup programs, open ports, disk encryption.
- **Build:** read-only system queries; a plain-words report with one fix per item; nothing changed without a yes.
- **Done when:** the report lists the real state of each item on this machine.

## Silent SOS
- **What:** a hidden emergency alert: a secret phrase (or a button pattern) sends the person's location and a fixed message to chosen contacts, quietly.
- **Build:** set up with locked rules (`docs/03-safety.md` section 9); the phone sends the SMS with its location; a drill mode sends a clearly marked test; the phrase must match exactly.
- **Safety:** the rules can't be changed by chat; the setup says it is not an emergency service.
- **Done when:** a drill reaches the chosen contact as a marked test, and normal sentences never trigger it.

## Offline message relay (experimental)
- **What:** when there's no network, short messages and SOS hop between nearby devices running the app over Bluetooth.
- **Build:** Bluetooth LE advertising with small, signed, expiring packets; store and forward.
- **Done when:** a message reaches a second device with Wi-Fi and mobile data off.

## Control the person's own home devices
- **What:** TV, printer, smart plugs on their own network.
- **Build:** discover with mDNS and SSDP; each device approved one by one, with a name; control through its local API.
- **Done when:** an approved smart plug turns on and off by voice.

## Encrypted backups
- **What:** a nightly versioned backup of everything the AI knows.
- **Build:** see `docs/03-safety.md` section 12: compress, encrypt (AES-GCM with a key from a passphrase via scrypt or Argon2), rotate copies; a restore command.
- **Done when:** a backup is made and restored into a fresh data folder with the same memories.

## Self-test
- **What:** once a month the AI tests its own setup, safely: tries prompt injections on itself, checks the gate, checks the sandbox limits, and reports what to fix.
- **Build:** a fixed test suite (injection pages, tool misuse attempts, sandbox escapes against the local reader only); a report; fixes proposed, never applied without review.
- **Done when:** the suite runs and every check passes, or fails with a clear fix.

## Self-healing
- **What:** when a worker crashes or a model stops answering, it restarts it, and if that keeps failing it tells the person once.
- **Build:** the watchdog in `docs/02-architecture.md` section 12; a nightly read of the error log that proposes code fixes as a diff for review.
- **Done when:** killing a worker brings it back within 10 s, with a log line.
