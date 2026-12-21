# SkillForge

A career tool that analyses your skills against target roles, estimates how well your resume matches a job description, and finds current job openings with source links.

It was my first AI build (September 2025, with Lovable). In December 2026 I rebuilt it to run inside Claude, as a learning project in migration, cost and AI guardrails. Both versions are in this repo.

## Two versions

| | v1: Lovable build (Sep 2025) | v2: Claude-hosted rebuild (Dec 2026) |
| --- | --- | --- |
| How it runs | Web app hosted on Lovable | One web page hosted by Claude |
| Front end | React 18, TypeScript, Vite, Tailwind, shadcn/ui | Plain JavaScript and CSS; pdf.js is loaded only to read a PDF resume |
| Sign-in and data | Supabase Auth, PostgreSQL with row-level security, Storage for resume files | The user's Claude account and Claude's built-in database, private per user |
| AI | OpenAI gpt-4o-mini, through Supabase Edge Functions | Claude; users choose how deep each step goes |
| Job search | JSearch API via RapidAPI | Claude web search, keeping only jobs with verifiable source links |
| Running cost to me | About $0 on free tiers; AI and job search billed to my accounts as usage grows | $0: each user's AI calls run on their own Claude plan |
| Guardrails | Fallback answers when AI parsing failed | 19 written rules, 24 unit tests, a 12-case live eval set |
| Status | Live demo at https://mysk.lovable.app, to be retired | In testing, shared privately |
| Code | [`src/`](src/), [`supabase/`](supabase/) | [`v2/`](v2/) |

v2 runs only inside Claude, so its users need a Claude account.

## What v2 does

- **Profile:** role, skills, target roles and resume (pasted, or read from a PDF in the browser). Claude drafts a short bio and goals.
- **Skills analysis:** strengths, gaps by priority, and a learning path. A strength is shown only if it appears in your profile or resume.
- **Resume match:** an estimated score out of 100, matched and missing keywords, and suggested rewrites. Labelled as an estimate, not a real applicant tracking system's score.
- **Job search:** current openings found by web search. Only roles, companies and locations are sent; the resume never is.
- **Depth levels:** Auto, Quick check, Detailed review or Expert review, each saying how much of your Claude usage it takes. Every result shows which model answered.
- **Your data:** export, import, or delete everything. Results are deleted after 90 days, and there's a cap of 20 AI runs a day.

## Documents

- [Migration log](docs/MIGRATION_LOG.md): what moving from v1 to v2 saved, gained and gave up
- [Guardrails and evals](docs/GUARDRAILS.md): what the app does and must never do, and how each rule is checked
- [v2 design](docs/V2_DESIGN.md): decisions, data layout and build checklist
- [Cost analysis](docs/COST_ANALYSIS.md): v1's cost per AI call and where the real cost was
- v1 documents written during the Lovable build: [tech stack](docs/TECH_STACK.md), [architecture](docs/ARCHITECTURE.md), [features](docs/FEATURES.md)

## What I learned

**From v1**
- **A working build is not a working product.** Lovable produced the app in two days, but the first version needed rework: skill suggestions weren't accurate and resume matching wasn't reliable. Getting the AI's answers right took more effort than building the screens.
- **The AI was the cheap part.** Model calls cost a fraction of a cent; the job-search API, called many times per request, was the real cost and quota risk.
- **Plan for the AI failing.** The skills and resume features fall back to a rule-based answer if the model errors or returns invalid JSON. Profile content doesn't.
- **Structured output needs strict settings.** Asking for JSON at a creative temperature leads to parse failures.

**From the move to v2**
- **Hosting choices are cost choices.** The same features went from four services and three API keys to none.
- **Write the guardrails before the code.** Listing what the app must not do first kept the prompts, validators and tests consistent.
- **Check a model's output before the user sees it.** Validation, one retry on a stronger model and grounding checks catch what a prompt alone doesn't.

## Running it

**v2 tests and build** (Node 18 or later, no install needed):

```bash
cd v2
node --test      # 24 unit tests, no AI calls
node build.js    # writes dist/index.html, the page published to Claude
```

**v1 locally** (legacy):

```bash
npm install
npm run dev
```

v1 needs its Supabase project and the OpenAI and RapidAPI keys set as Supabase secrets; the AI features don't work without them.
