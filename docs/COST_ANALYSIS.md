# Cost Analysis

What SkillForge costs to run per user action, where the money actually goes, and what I would change.

**Bottom line:** the AI is the cheap part. A full user journey costs well under one US cent in model fees. The expensive, quota-limited part is the job-search API, because of how many searches one request triggers.

## AI calls

All three AI features call OpenAI's `gpt-4o-mini` through Supabase Edge Functions.

| Feature | Function | Input tokens (est.) | Output tokens (est.) | Cost per call (est.) |
| --- | --- | --- | --- | --- |
| Skills analysis | `analyze-skills` | ~900 | ~1,500 (cap 2,000) | ~$0.0010 |
| ATS resume analysis | `ats-analyzer` | ~2,300 | ~1,000 (cap 2,000) | ~$0.0009 |
| Profile bio or career goals | `generate-profile-content` | ~200 | ~250 (cap 500) | ~$0.0002 |

Prices: $0.15 per million input tokens and $0.60 per million output tokens for `gpt-4o-mini`, from OpenAI's model page (checked December 2026). Token counts are estimates from prompt length (about 4 characters per token) plus a typical resume and job description; they are not measured from live traffic.

**A full journey** (bio, goals, one skills analysis, three ATS checks) is about **$0.004**, or roughly **$4 per 1,000 users**.

Output tokens drive most of the cost: they are four times the price of input, and the skills analysis asks for a long JSON report.

## Job search: the real cost driver

`search-jobs` calls the JSearch API (via RapidAPI) once for every combination of target company, target role (up to 2) and location (up to 3), plus a fallback search per company and role when nothing is found.

| Target companies | Searches per request (worst case) |
| --- | --- |
| 3 | up to 24 |
| 5 | up to 40 |
| 10 | up to 80 |

JSearch's free plan has a small monthly allowance that stops when used up, so a handful of searches can exhaust it. Paid plans are priced by request volume.

## What I would change

1. **Search once per role and location, then filter by company in code.** Five companies would drop from up to 40 calls to about 6.
2. **Cache job results** for a day per query, and cache the skills analysis until the profile changes.
3. **Send compact prompts.** The ATS prompt includes the profile as pretty-printed JSON; compact JSON and a length cap on very long job descriptions cut input tokens without losing meaning.
4. **Ask for structured output.** Use the API's JSON mode and a lower temperature for the ATS check (it runs at 0.7). That reduces parse failures, which today fall back to a rule-based answer.
5. **Plan the model change.** OpenAI now marks `gpt-4o-mini` as deprecated. Moving to a current small model should be tested against a fixed set of sample profiles and job descriptions before switching.
6. **Set limits.** A daily cap per user on AI calls and job searches, so one heavy user can't exhaust the budget or quota.
7. **Stop logging full model responses** in the ATS function. It doesn't cost money, but it writes users' resume analysis to logs.
