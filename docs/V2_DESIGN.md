# SkillForge v2: Claude-hosted design

Status: built and created as a private Claude artifact on 21 Dec 2026. Guardrails and evals are in `GUARDRAILS.md`; what the move saved and cost is in `MIGRATION_LOG.md`. Source is in `v2/` (`v2/README.md` says how to build, test and update it).

## Decisions

| Decision | Choice |
| --- | --- |
| Where v2 lives | A published Claude artifact (a single web page hosted by Claude) |
| Money | Nothing outside the owner's Claude Pro plan. No Supabase, Lovable, OpenAI or job-search API bills |
| Who pays for AI calls | Each user's own Claude account. The owner pays nothing for other people's usage |
| Models | Claude only. OpenAI and Gemini are shown in the model picker as "coming later" |
| v1 (Lovable app) | Retired once v2 is live and tested |

## What changes, from what to what

| Part | v1 (today) | v2 |
| --- | --- | --- |
| Hosting | Lovable (mysk.lovable.app) | Claude artifact, shared by link |
| Front end | React, Vite, Tailwind, shadcn | One HTML page, plain JavaScript, charts as simple HTML bars |
| Sign-in | Supabase Auth | The viewer's Claude account (`user` capability) |
| Database | Supabase PostgreSQL: `profiles`, `skills`, `skill_analysis`, with row-level security | Claude artifact database (`db` capability), each user's data in a private path |
| Server code | 4 Supabase Edge Functions (Deno) | None. The page calls Claude directly (`sample` capability) |
| AI model | OpenAI gpt-4o-mini (deprecated) | Claude, through three model tiers: quick, default, complex |
| Job search | JSearch API via RapidAPI (free quota runs out fast) | Claude web search (`sample` with `webSearch: true`) |
| Resume input | Pasted text | Pasted text or a PDF read in the browser (pdf.js from cdnjs). The file itself is never stored |
| Export | none | Download the report (`downloads` capability) |
| Secrets | OpenAI key, RapidAPI key, Supabase keys | None |

## Features carried over

1. **Profile:** name, current role, experience, skills, target roles, target companies, locations. AI drafts a short bio and career goals.
2. **Skills analysis:** strengths, gaps against target roles, market insights, learning recommendations, shown on a dashboard with charts.
3. **ATS resume check:** a resume scored against a pasted job description, with missing keywords and suggested rewrites.
4. **Job search:** current openings for target roles, companies and locations, each with its source link.

## Depth levels and the model choice

Users choose how deep each step goes. The page shows what each level gives and that deeper levels use more of the user's own Claude usage.

| What the user sees | Claude tier behind it | Used for |
| --- | --- | --- |
| **Auto (recommended)** | Picks per step (below) | Default for everyone |
| **Quick check** | `default`, short output | A score and the top three gaps |
| **Detailed review** | `default`, full output | Section-by-section feedback and rewrites |
| **Expert review** | `complex` | Hardest cases: career switches, senior roles |
| OpenAI, Gemini | Greyed out, "coming later" | Placeholder for a standalone version |

Auto's rules:
- `quick` tier only for sorting and tagging: pulling a skills list out of a resume, grouping job results. Claude's guidance is that the quick tier should not write advice.
- `default` tier for every analysis and anything written for the user.
- If an answer fails validation (broken JSON, missing fields), retry once on the next tier up, then show a clear error.

## Data model (artifact database)

Everything a user saves is private to them: `data/users/{id}/...`, where `{id}` comes from `user.id()`.

| Path | Holds |
| --- | --- |
| `data/users/{id}/profile` | Profile fields and resume text |
| `data/users/{id}/profile/bios/{id}` | Drafted bios and goals |
| `data/users/{id}/profile/analyses/{id}` | Skills analysis results |
| `data/users/{id}/profile/atsChecks/{id}` | Resume match results (the job description is kept to 300 characters) |
| `data/users/{id}/profile/savedJobs/{id}` | Jobs the user saved, with source link |
| `data/users/{id}/usage` | Today's AI run count (daily cap) |
| `evals/{runId}` | Live eval runs, readable and writable by the owner only |

Every saved result carries its depth level, the tier that answered and the time.

The database holds 100 MB in total, so store text results only, never files.

**Sharing with others.** Users link their Claude account by signing in to Claude; the app never asks for passwords or keys. On a Pro plan, a person the link is shared with may not have permission to save to the database. The app then keeps their data in their browser only and says so on the Account tab. To let someone save to their account, invite them by email from the Share menu.

## Guardrails

- **Test set before release:** 15 to 20 made-up profiles and job descriptions in `v2/test-set/`. Each depth level must give valid, sensible output on all of them before it is offered.
- **Structured output:** ask for JSON, validate it, and never show raw model text as HTML.
- **Privacy:** resume text is sent to Claude only for analysis calls. Web-search calls get only role, company and location, never the resume.
- **Honest labels:** deeper levels say "uses more of your Claude usage" and "deeper analysis, not a guaranteed better result".
- **Limits:** handle `rate_limited` (the user hit their Claude limit) with a plain message. No automatic retries in a loop.
- **Caching:** reuse a saved analysis until the profile changes; Claude's own 5-minute replay cache covers repeat clicks.

## Limits of this design

- Every user needs a Claude account and must allow the page to use Claude on first use.
- Users on lower plans get the tier their plan allows; the page shows which tier answered.
- It cannot sell credits or run its own billing. That needs the standalone version (below).
- Web search may not be available to every viewer; the fallback is pasting job links or descriptions.

## Later: a standalone version (not now)

Kept for reference, if SkillForge becomes a paid product. It would run on free hosting (Vercel or Netlify) with Supabase's free plan, call the Claude API through a provider layer (so OpenAI or Gemini can be added), and add an admin budget, credits and payments. Claude API usage would then cost money: Pro plans include no API credits.

Estimated model cost per user journey (two profile texts, one skills analysis, three ATS checks), using the token estimates in `COST_ANALYSIS.md` plus about 30% for Claude's tokenizer:

| Model | Per journey | Per 1,000 users |
| --- | --- | --- |
| gpt-4o-mini (v1) | ~$0.0042 | ~$4.20 |
| Claude Haiku 5.5 | ~$0.0043 | ~$4.30 |
| Claude Sonnet 5.5 | ~$0.086 | ~$86 |
| Claude Opus 5.5 | ~$0.17 | ~$173 |

Prices from Anthropic's pricing page, checked 21 Dec 2026.

## Build plan

**Phase 1: skeleton**
- [x] Layout, account panel, profile form saved to the database
- [x] Created as a private Claude artifact

**Phase 2: AI features**
- [x] Bio and goals, skills analysis, resume match, each with depth levels and Auto
- [x] JSON validation and one retry on the next tier
- [x] Skills gaps shown as bars

**Phase 3: job search and export**
- [x] Web search for jobs, with source-link checks
- [x] Download the report

**Phase 4: test and launch**
- [x] Build the test set, guardrail list and unit tests
- [ ] Run every level against the test set in the Evals tab (Auto run 1 on 21 Dec: 66 of 69 checks; fixes in `GUARDRAILS.md` decisions log. Quick, Detailed and Expert still to run)
- [ ] Share the link with two or three people for feedback
- [ ] Update the README and LinkedIn project entry

**Phase 5: retire v1**
- [ ] Tag the last v1 commit `v1-lovable`
- [ ] Unpublish the Lovable app
- [ ] Pause or delete the Supabase project
- [ ] Revoke the OpenAI and RapidAPI keys
- [ ] Move v1 code into `legacy/` or remove it, keeping the tag

## Starting in the SkillForge project

Open a session in the project with the `hemu18/mysk` repo attached and say: "Read CLAUDE.md and docs/V2_DESIGN.md, then continue from the first unticked item."
