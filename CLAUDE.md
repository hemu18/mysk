# SkillForge

AI career tool: profile, skills analysis, ATS resume check, job search.

- **v1** (the code in `src/` and `supabase/`) is the original Lovable build: React + Supabase + OpenAI. It is legacy and will be retired.
- **v2** is being rebuilt as a Claude-hosted artifact in `v2/`. The plan, decisions and build checklist are in `docs/V2_DESIGN.md`. Start there.

Rules for this repo:
- No paid services. Everything must run on the owner's Claude Pro plan; AI calls use each viewer's own Claude account.
- No secrets in the repo.
- Every claim in the README and docs must be true and checkable. Estimates are labelled as estimates.
- Ask before deleting v1 code or retiring live services.
