# Communication

Every send goes through the confirmation card, and the limits in `docs/03-safety.md` section 7 apply.

## Mail helper
- **What:** sorts incoming mail, summarises threads, drafts replies, and sends a fixed thank-you or "we got your message" reply for chosen inboxes.
- **Needs:** the internet (network) and the person's mail account.
- **Build:** the provider's official API (Gmail API, Microsoft Graph) or IMAP/SMTP with an app password, the token in the keychain; rules first, the fast model for unclear mail; drafts saved in the mailbox as drafts. Template replies only for inboxes and senders the person picked.
- **Safety:** mail is untrusted content; no send without a yes, except the template replies the person set up.
- **Done when:** 20 test mails are sorted sensibly, a draft appears in Drafts, and nothing is sent without approval.

## Messages through the phone's own app
- **What:** "message Mum that I'll be late": the phone's own messaging app sends it.
- **Build:** the phone opens a share intent or the app's own "send to" link with the text filled in; the person taps send, or the accessibility service taps it after a yes on the laptop.
- **Safety:** saved contacts only; one confirmation per message; a pause between messages; a daily cap. Use official business APIs for anything automatic.
- **Done when:** a message opens ready to send to the right contact, and nothing goes without the yes.

## Drafts in the person's own style
- **What:** replies and posts that sound like the person.
- **Build:** a style profile from examples they pick (10 to 30 of their own messages): length, greetings, emoji or not, tone; the deep model drafts with it.
- **Safety:** the person always sends it themselves.
- **Done when:** the person rates 3 of 5 drafts as "sounds like me".

## Group chat digest
- **What:** goes through busy group chats (exports, or notifications the person allows) and keeps only what matters to them: mentions, dates, decisions, questions for them.
- **Build:** read the chosen sources; the fast model tags each message; a short digest.
- **Done when:** a 200-message export gives a digest with every mention of the person.

## Meeting participant
- **What:** joins a video meeting as a named, visible participant to take notes for the person.
- **Build:** a browser automation (Playwright) joining with the name "<AI name> (notes for <person>)"; capture the meeting audio; notes as in `03-knowledge-study.md`.
- **Safety:** only when the person starts it; it says in the chat that it is taking notes.
- **Done when:** it joins a test meeting under the right name and produces notes.

## Talk to other AI agents
- **What:** connects to other agents and tools over open protocols: MCP servers (tools) and A2A (agent to agent).
- **Needs:** the internet only for remote agents (network); local MCP servers work offline.
- **Build:** the MCP Python SDK (https://github.com/modelcontextprotocol/python-sdk) as a client, so each MCP server's tools join the catalogue with a risk level the person confirms; A2A (https://github.com/a2aproject/A2A) to send tasks to other agents and receive results.
- **Safety:** a new server's tools start as `ask` until the person sets them; never send memories to another agent without a yes.
- **Done when:** a local test MCP server's tool is used in a chat after approval.

## Connector from API docs
- **What:** "connect to <service>": the AI reads the service's official API docs and writes a small, tested connector module.
- **Needs:** the internet (network) and the service's own account or key.
- **Build:** the web reader fetches the docs; the deep model writes the module with typed functions and tests against the docs' examples; the person reviews the code before it's switched on; the keys go in the keychain.
- **Done when:** a connector for a public test API passes its tests and its tools show up in the catalogue.
