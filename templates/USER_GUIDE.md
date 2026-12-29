# <Name>: your guide

Written for this exact build and this person's system: keep only the lines that fit, and write each command exactly as they type it (Windows: `.\<name>.cmd --check`, macOS: `./<name>.command --check`, Linux: `./<name>.sh --check`). Keep it short and plain; use the person's words for things.

## Start and stop
- Start: double-click `<name>.cmd` (Windows) or `<name>.command` (macOS), or run `./<name>.sh` (Linux).
- Check it: `<name> --check` (only `ok` and `warn` lines mean it's healthy).
- Stop everything at once: the Stop all button, Ctrl+Shift+K, or `<name> --stop`.
- Close it: `<name> --quit`.

## What it can do
One line per feature: what it does and an example of how to ask for it.
- Chat: "..."
- Memory: "remember that ...", and where to see and edit what it remembers.
- Maths: "what's 18% of 2,450"

## Make it look like yours
Settings changes its name, the colour, light or dark, the orb and how much it moves. A new name cuts a new orb. "Save picture" keeps your orb as an image.

## What it will always ask first
The actions that show a confirmation card, and how to say yes or no.

## Where your data is
The data folder path, what is in it (chats, memories, settings, logs), and what never leaves the computer.

## Back up and restore
How to back up, where the backups go, and how to restore one. If backups aren't built yet, say that, and how to copy the data folder by hand.

## Update
Stop it, back up, get the new code (or ask your coding agent to apply a change), reinstall packages, start it.

## Phone
(Only if the phone app was built: `docs/06-phone-and-remote.md` section 7.) How to pair, re-pair after changing Wi-Fi, revoke a lost phone, and the battery settings for this phone. If Tailscale was set up: how to use the phone away from home (Tailscale on on both, computer awake, no other VPN on), how to see which route the app used, and what to do when it only works at home.

## Remove everything
Which folders to delete, which startup entry to remove, which models to remove from the model runtime (only the ones this AI downloaded).

## Not tested yet on this computer
Anything the build couldn't check here (for example a phone not connected yet, or the double-click start).
