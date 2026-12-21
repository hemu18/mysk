# SkillForge v2

The Claude-hosted rebuild of SkillForge: one web page that runs as a Claude artifact, calls Claude on each viewer's own account and saves data privately per user.

| File | What it is |
| --- | --- |
| `src/core.js` | Prompts, validation and every guardrail the code enforces. Pure functions, unit-tested |
| `src/app.js` | The page's behaviour: storage, Claude calls, rendering, evals tab |
| `src/page.html` | Markup and styles |
| `tests/core.test.js` | Unit tests, one or more per guardrail (`node --test`) |
| `evals/test-set.json` | 12 made-up cases for the live evals tab |
| `build.js` | Inlines everything into `dist/index.html`, the page that gets published |

## Build, test, update

```
cd v2
node --test        # unit tests, no AI calls
node build.js      # writes dist/index.html
```

Then republish `dist/index.html` to the same artifact URL with the capabilities `sample` (with web search), `db` (rule: `evals` read and write owner only), `user` and `downloads`.

Rules: see `../docs/GUARDRAILS.md`. Design and checklist: `../docs/V2_DESIGN.md`.
