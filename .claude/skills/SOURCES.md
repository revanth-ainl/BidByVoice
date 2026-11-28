# Skills in this repository

These are developer skills for the coding agents that build BidByVoice (Claude Code, Codex and
others). They are tooling, not product code. `.agents/skills` is a symlink to `.claude/skills`, so
every agent harness sees the same set.

| Skill | Copied from | Use in BidByVoice |
|---|---|---|
| `om-spec-writing` | our bid-management repo (originally AIERPLayer / Open Mercato), verbatim | Write a spec in `.ai/specs/` before a requirement is built. |
| `om-implement-spec` | same, verbatim | Build a spec phase by phase with tests and a review gate; record progress in the spec. |
| `om-fix-specs` | same, verbatim | Keep spec filenames in the `YYYY-MM-DD-slug.md` convention. |
| `om-mockup-prototype` | same, verbatim | Clickable prototype of the Talk / Tenders / Activity screens before building them. |
| `om-wcag-guardian` | same, verbatim (draft) | Accessibility review of the UI. Run only when asked by name. |
| `frontend-design` | AINexLayer | Build the screens: layout, empty / loading / error states, responsive. |
| `web-design-guidelines` | AINexLayer | Review the UI against web interface guidelines. |
| `vercel-react-best-practices` | AINexLayer | React / Next.js performance rules while writing the app. |
| `playwright-testing` | AINexLayer | End-to-end tests of the core voice flow (sample-sentence buttons, fake speech input). |
| `emil-design-eng` | AIWorkLayer | UI polish: the mic button, listening state, confirmation card. |
| `prototype` | AIWorkLayer | Try several versions of one UI piece behind a picker. Run only when asked. |

## Reading the `om-*` skills in this repository

They were written for the Open Mercato monorepo. Where they say:

| Their reference | Use instead |
|---|---|
| Root `AGENTS.md` task router | This repo's `README.md` and the requirement tasks in AIWorkLayer (project BBV) |
| `.ai/specs/`, `.ai/specs/enterprise/` | `.ai/specs/` only |
| `yarn …` validation commands | This repo's own test, lint and `docker compose up` commands |
| `@open-mercato/ui`, the Open Mercato design system | This repo's own UI |
| GitHub issues / PRs | AIWorkLayer tasks (project BBV) |

## Not copied

- Python-only skills (`tdd`, `python-patterns`): the stack is not chosen yet; add them if the back end is Python.
- `shadcn`, `pick-ui-library`, animation skills: add only if the chosen UI stack needs them.
- The Open Mercato PR / issue automation, ORM, upgrade and design-system skills.
- Any agent logic from our other products: this repository must contain only code written for the hackathon.
