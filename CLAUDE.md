# SkillForge

AI career tool: profile, skills analysis, ATS resume check, job search.

- **v1** (the code in `src/` and `supabase/`) is the original Lovable build: React + Supabase + OpenAI. It is legacy and will be retired.
- **v2** is the Claude-hosted rebuild in `v2/`, live as a private artifact: https://claude.ai/artifact/YXbSMQ5P5iZaBLTiPQA9m9
  - Plan and checklist: `docs/V2_DESIGN.md`. Guardrails and evals: `docs/GUARDRAILS.md`. Savings and trade-offs: `docs/MIGRATION_LOG.md`.
  - Build and test: `cd v2 && node --test && node build.js`, then republish `v2/dist/index.html` to the same artifact URL.
- Any change to prompts or rules must keep `node --test` passing, and new rules get an ID in `docs/GUARDRAILS.md`.

Rules for this repo:
- No paid services. Everything must run on the owner's Claude Pro plan; AI calls use each viewer's own Claude account.
- No secrets in the repo.
- Every claim in the README and docs must be true and checkable. Estimates are labelled as estimates.
- Ask before deleting v1 code or retiring live services.
