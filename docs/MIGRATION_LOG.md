# Migration log: SkillForge v1 to v2

A learning project: what it took to move my first AI app (built with Lovable in September 2025) to a Claude-hosted rebuild in December 2026, what it saved, and what it cost in trade-offs. SkillForge is not a commercial product.

## At a glance

| | v1 (Lovable, Sep 2025) | v2 (Claude-hosted, Dec 2026) |
| --- | --- | --- |
| Hosting | Lovable | Claude artifact (private link) |
| Front end | React, Vite, Tailwind, shadcn | One HTML page, plain JavaScript |
| Sign-in | Supabase Auth | The viewer's Claude account |
| Database | Supabase PostgreSQL, 3 tables, 27 row-level security policies | Claude artifact database, each user's data in a private path |
| Server code | 4 Supabase Edge Functions | None |
| AI | OpenAI gpt-4o-mini (since deprecated) | Claude, three tiers chosen per step |
| Job search | JSearch API via RapidAPI | Claude web search, with source links |
| Secrets to manage | OpenAI key, RapidAPI key, Supabase keys | None |
| Services to keep alive | Lovable, Supabase (free plan pauses after a week unused), OpenAI, RapidAPI | Claude only |
| Code size | About 7,600 lines of app code, plus a 50-component UI kit and 68 npm packages | About 870 lines of app code, plus 190 lines of tests, no npm packages (pdf.js loads from a CDN only to read PDFs) |
| Guardrails | Fallback answers when AI parsing failed | 19 written rules, 24 unit tests, a 12-case live eval set |

Line counts are from the repo on 21 Dec 2026. v1's count excludes the UI kit but includes two components over 1,000 lines each.

## What it costs to run

| | v1 | v2 |
| --- | --- | --- |
| My cost today | About $0 (free tiers) | $0 |
| AI cost per user journey | About $0.004 on my OpenAI account (estimate) | Paid by each user's own Claude plan, not by me |
| AI cost at 1,000 users | About $4 on my account (estimate) | $0 to me |
| Job search | JSearch free quota runs out fast; one search could make up to 40 API calls | Included in Claude web search on each user's plan |
| Database | Free plan, pauses after a week without use | Included with the artifact (100 MB) |

A user journey is two profile texts, one skills analysis and three resume checks. The v1 estimate comes from `COST_ANALYSIS.md`; it is not measured from live traffic.

**What I saved:** every running cost on my side, three external accounts and their keys, and the risk of a surprise bill or a quota running out. The bigger saving is upkeep: no backend, no database server and no dependency updates.

## What I gained

- **Model choice with honest labels:** users pick Auto, Quick, Detailed or Expert, see how much of their usage each takes, and every result says which model answered.
- **Written guardrails, tested:** each rule has an ID, a place in the code that enforces it, and a test or eval that checks it (`GUARDRAILS.md`).
- **Privacy by design:** the resume never goes to web search, PDFs are read in the browser and not stored, and nobody else can read a user's data, including me.
- **No invented jobs or skills:** jobs without a verifiable source link and strengths not found in the user's own profile are dropped, and the app says so.
- **A daily cap, export and import, 90-day expiry and a delete-everything button,** which v1 didn't have.

## What I gave up

- **Every user needs a Claude account.** v1 worked for anyone with an email address.
- **Claude only.** v1 could have swapped AI providers; v2 lists others as "coming later".
- **No way to charge for it.** That would need the standalone version described in `V2_DESIGN.md`.
- **People I share it with may not be able to save to the database.** On a Pro plan, a visitor's access level can stop them saving to their account; v2 then keeps their data in their browser and says so.
- **Charts are simpler.** v1 had an interactive charting dashboard; v2 keeps v1's colourful look (gradient header, coloured cards, a guided four-step journey) but shows skills as simple bars and the match as a score ring.

## What I learned

1. **Hosting choices are cost choices.** The same features went from four services and three keys to none, because the AI bill moved to each user's own plan.
2. **Write the guardrails before the code.** Listing what the app must not do first made the prompts, the validators and the tests line up with each other.
3. **A model's output needs a check before it reaches the user.** Validation, one retry on a stronger tier, and grounding checks catch what a prompt alone doesn't.
4. **Every migration has trade-offs worth writing down.** v2 is cheaper and safer for me, but narrower for users.

## Status

- [x] v2 built, unit tests passing, created as a private Claude artifact (21 Dec 2026)
- [ ] Run the live eval set on each level and record results here
- [ ] Use it myself for a week
- [ ] Retire v1 (Phase 5 in `V2_DESIGN.md`)
