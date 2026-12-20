# Web, research and watching

All of these go through the sandboxed web reader (`docs/02-architecture.md` section 7). If the person chose "fully offline", skip this file.

## Read a page or search
- **What:** "what does this page say", "search for the best study lamp under 2,000".
- **Build:** `web_search` and `web_read` tools backed by the sandboxed reader; answers cite the links.
- **Safety:** untrusted content (`docs/03-safety.md` section 2); search terms are cleaned of emails and long numbers.
- **Done when:** a search answer cites at least two links; a page with hidden instructions changes nothing.

## News on a topic
- **What:** "what's new in AI today" gives the latest and most talked-about stories, short.
- **Needs:** the internet (network) and the web reader.
- **Build:** search news sources and feeds (RSS where possible), drop duplicates (similar titles), rank by freshness and how many sources carry it, then a 5-line summary with links.
- **Done when:** a topic gives 5 stories from the last 48 hours, no duplicates.

## Research team
- **What:** "research <question>": several agents look at it from different angles at once, then one verdict with numbered sources.
- **Needs:** tier 3+ (tier 2 runs the agents one after another).
- **Build:** the deep model splits the question into 3 to 5 angles; each agent searches and reads through the web reader and writes findings with links; a final pass compares them, notes disagreements and writes the verdict. Show progress per agent in the app.
- **Done when:** a comparison question gives a verdict with 5+ distinct sources and notes where the sources disagree.

## Watch a page or an event
- **What:** "tell me when this is back in stock", "tell me when the price drops below 1,500", "tell me when the match starts", "call me if the result is announced".
- **Build:** a watch = URL + condition + how often + how to alert. Each check reads the page, makes sure it is fresh (page date or headers; reject cached copies), and lets the fast model judge the condition with the old and new text. Alert once, then stop or keep watching as the person chose.
- **Done when:** a test page changed by hand triggers exactly one alert; a stale copy doesn't.

## Price hunter
- **What:** share a product link (from the phone or the browser) and get its price now, plus an alert when it drops below a number.
- **Build:** a watch with a price condition; extract the price from structured data on the page first (JSON-LD), the model second.
- **Done when:** a product page gives the right current price and a set alert target.

## Trend spotting
- **What:** spots topics in the person's field while they're still rising.
- **Build:** a daily job that counts mentions across chosen sources over time and flags fast growth early; a weekly summary.
- **Done when:** the summary lists rising topics with their growth numbers.

## Website uptime watch
- **What:** for people with a website: checks it every hour and alerts (app, phone) the moment it's down, and once when it's back.
- **Build:** a scheduled HTTP check: status code, a word that must be on the page, response time, and known hosting "paused" or "suspended" pages; a log of checks; repeat the alert every few hours while it's down.
- **Done when:** a test address that returns 404 raises one alert; when fixed, one "back up" alert.

## Website health
- **What:** for the person's own sites: broken links, missing page titles, slow pages, errors; it prepares fixes for the person to apply.
- **Build:** a small crawler (own site only, polite rate), checks per page, a report with suggested changes; nothing is changed on the site by itself.
- **Done when:** a site with one broken link gets it reported with the page it's on.
