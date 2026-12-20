# Creating and building

## Social post helper
- **What:** turns the person's work into ready-to-post drafts per platform, with a schedule they approve.
- **Needs:** the internet to post (network); drafts work offline.
- **Build:** drafts from a short brief (what was made, the main point, a link); per-platform length and hashtag rules; a queue with states (draft, approved, posted, held). Post through official APIs where they exist, or hand the draft and image to the person.
- **Safety:** each post needs approval or a standing rule; a last rule check just before posting holds anything that breaks a rule (`docs/03-safety.md` section 7).
- **Done when:** one brief gives drafts for three platforms; an approved one posts (or is handed over) at its time; a rule-breaking one is held.

## Short video maker
- **What:** a short vertical or wide video from a script: text animations, screen recordings, music, voice-over.
- **Build:** HTML/CSS animations rendered to frames (Remotion https://github.com/remotion-dev/remotion, whose licence is free for individuals and small teams only, or HyperFrames https://github.com/heygen-com/hyperframes), or FFmpeg filters; the local voice for narration; licensed music only; loudness at -14 LUFS for social.
- **Done when:** a 15-second script becomes a video with synced voice and captions.

## Test a post on a simulated audience
- **What:** before posting, a set of simulated reader profiles react to the draft: what they'd click, skip or misread.
- **Build:** the deep model plays 20 to 100 short personas built from the person's target audience; collect the reactions; summarise the top fixes.
- **Safety:** label clearly as a simulation, not real people's opinions.
- **Done when:** a draft gets a summary with the three most common reactions and suggested edits.

## Proof of authorship
- **What:** stamps the person's images and videos with a content-credentials seal, and later checks whether a file found online is theirs.
- **Build:** C2PA (https://github.com/contentauth/c2pa-python) signing with the person's own key (self-issued unless they get a certificate); a perceptual hash to find re-uploads.
- **Done when:** a signed image validates, and an edited copy shows as changed.

## Prototype from a spoken description
- **What:** "a login screen for a gym app with a dark theme" becomes a clickable HTML prototype.
- **Build:** the deep model writes one HTML file; edits are small find-and-replace changes instead of full rewrites (much faster on local models); a preview in the app.
- **Done when:** the description gives a working page, and "make the button bigger" changes only that.

## Idea to working web app
- **What:** one sentence becomes a small working web app or landing page, tested locally.
- **Build:** plan, write files, run the tests, show a local preview; deploy only on an explicit "deploy" command to a free host the person is signed in to.
- **Safety:** never buys a domain, never adds payments, never deploys by itself.
- **Done when:** "a habit tracker for students" runs locally with its tests passing.

## Coding helper
- **What:** plans, writes, builds and tests code in a folder the person picks, and shows a diff before anything is kept.
- **Build:** read the folder; the deep model plans; edit files on a git branch; run the tests in the sandboxed code runner; show the diff; the person accepts or rejects.
- **Done when:** "add a dark mode toggle" on a sample project gives a working diff with passing tests.

## Devlog and case study drafts
- **What:** each finished piece of work becomes a short case study, a devlog entry and a social draft.
- **Build:** collect what changed (commits, notes, before/after numbers); the deep model writes; the person edits.
- **Safety:** remove private details before anything public; use a public profile card the person wrote, not their memories.
- **Done when:** one project gives the three drafts with no private details in them.

## Opportunity finder
- **What:** finds hackathons, competitions and gigs that match the person's skills, and drafts a pitch.
- **Needs:** the internet (network) and the web reader.
- **Build:** watched listing pages through the web reader; rank by match to a public skills card the person edits; a pitch draft per match.
- **Done when:** a weekly list of ranked matches arrives with drafts.

## Ideas overnight
- **What:** in the morning, a few new ideas from the person's recent work, notes and trends.
- **Build:** a night job: the deep model reads the week's notes and trend data and suggests 3 to 5 ideas with one line each on why.
- **Done when:** the morning report has ideas that reference the person's real work.

## Several attempts, best one shown
- **What:** for important text (a caption, a title, a reply), it makes several versions and shows only the best one, with the others one click away.
- **Build:** 3 to 5 attempts with different instructions or temperatures; a judging pass with clear criteria; show the winner and why.
- **Done when:** the chosen version scores best on the stated criteria and the others can be opened.

## Debate, then decide
- **What:** for a hard question, agents argue different sides and a judge gives the decision with reasons.
- **Build:** 2 to 3 role prompts (for, against, a practical view), two rounds each, then a judge prompt that must cite the strongest points.
- **Done when:** a decision question gives both sides and a reasoned verdict.

## Agent team with a progress board
- **What:** a crew of agents (planner, researcher, writer, checker) on one bigger task, with a live board of who's doing what.
- **Build:** a task graph; each agent's step is a brain call with its role and tools; results pass along the graph; a page shows the status per agent.
- **Done when:** a 4-part task finishes with each part visible on the board.
