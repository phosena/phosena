# Files and apps

## Find a file from a description
- **What:** "that biology PDF from October", "the photo of the bill from last week".
- **Build:** a file index of names, paths, types, sizes and dates over the person's folders (Windows: walk once, then watch for changes; or use the Windows Search index; macOS: Spotlight `mdfind`; Linux: `plocate` or a walk). The fast model turns the request into filters (type, date range, words); rank by match and recency; show the top 5 with Open / Show in folder.
- **Safety:** reads names and dates only; opens contents only when asked about that file.
- **Done when:** five loose descriptions each find the right file in the top 3.

## Fast file manager
- **What:** a file manager inside the AI's app: browse, copy, move, rename; much faster than the system one for folders full of small files.
- **Build:** parallel copy with a worker pool (small files are slow one by one); verify size and a hash on request; a progress bar with speed and time left; a benchmark page (time copying 10,000 small files against the system's own copy, on the same disk, and show both numbers honestly).
- **Safety:** never overwrites without asking; copies keep the originals.
- **Done when:** a 10,000-small-file copy is faster than the system copy on this machine, and the benchmark shows both real times.

## Tidy a messy folder (with Undo)
- **What:** "sort my Downloads": a preview of where each file will go (by type and date), then a move, then Undo.
- **Build:** rules first (extensions, dates), the fast model only for unclear files; an undo log of every move; "undo the last sort" puts every file back.
- **Safety:** `docs/03-safety.md` section 3; skip files that are open or very new.
- **Done when:** a 200-file folder is sorted after a preview, and Undo restores every file to its exact place.

## Open apps by name
- **What:** "open Spotify", "open my notes app".
- **Build:** index Start-menu shortcuts (Windows), `/Applications` (macOS) or `.desktop` files (Linux); fuzzy match the name; launch it. Ask when two match.
- **Done when:** 10 installed apps open by their common names.

## Send a folder to the phone
- **What:** "send this folder to my phone": any size, straight over the home Wi-Fi.
- **Needs:** the phone companion.
- **Build:** a resumable transfer over the paired, encrypted link (chunks with hashes); the phone saves to a folder the person picks.
- **Done when:** a 2 GB folder arrives intact (hashes match), and a broken transfer resumes.

## Screen timeline (opt-in)
- **What:** "what was that website I saw on Tuesday about cameras?" A searchable history of what was on the screen.
- **Needs:** tier 2+, plenty of disk.
- **Build:** a screenshot every few seconds only when the screen changed; OCR to text; keep the text and a small image; encrypted at rest; search by words and time; delete by day or by app.
- **Safety:** off by default; private windows excluded (`docs/03-safety.md` section 4); a pause button and an auto-delete after N days.
- **Done when:** a word seen on screen an hour ago is found with the right time and image; excluded apps never appear.

## AI in every text box
- **What:** select text in any app and press a hotkey: rewrite, shorten, fix grammar, translate, reply.
- **Build:** a global hotkey copies the selection (simulated Ctrl+C, then restore the old clipboard); a small pop-up near the cursor offers actions; the result replaces the selection on Accept.
- **Safety:** nothing replaced without Accept; skip password fields.
- **Done when:** in three different apps, selected text is rewritten and put back after Accept.
