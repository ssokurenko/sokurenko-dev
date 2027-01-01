---
title: Top 10 Agent Skills
description: The ten most-installed agent skills on skills.sh — what each does, how to install and run it, and which extra skills web developers should add.
cheatsheet:
  slug: agent-skills
  section: tooling
  summary: The ten most-installed skills on skills.sh and how to use them, plus honorable mentions for web developers and how to vet a skill first.
  topicVersion: "Dec 2026 · skills CLI 1.13.1"
  verifiedAgainst:
    - label: skills.sh — leaderboard, skill pages, and audits
      url: https://www.skills.sh/
    - label: skills.sh — FAQ (how ranking works)
      url: https://www.skills.sh/docs/faq
    - label: vercel-labs/skills — CLI reference and source
      url: https://github.com/vercel-labs/skills/blob/main/docs/commands.md
    - label: vercel-labs/agent-browser — core skill
      url: https://github.com/vercel-labs/agent-browser/blob/main/skill-data/core/SKILL.md
    - label: heygen-com/hyperframes — README and skills
      url: https://github.com/heygen-com/hyperframes
    - label: mattpocock/skills — README and skills
      url: https://github.com/mattpocock/skills
    - label: vercel-labs/agent-skills — skills
      url: https://github.com/vercel-labs/agent-skills
    - label: Claude Code — Skills
      url: https://code.claude.com/docs/en/skills
  lastVerified: 2026-12-31
  difficulty: beginner
  tags: [ai, agents, skills, claude-code, cli]
  related: [foundations/ai-building-blocks, tooling/claude-code, tooling/pstack, practices/supply-chain-security]
---

## Mental model

A skill is a folder with a `SKILL.md` file: instructions your agent reads when a task calls for them. It adds a **procedure**, not intelligence, and the agent follows it with every permission you gave the agent. The skills.sh rank counts installs, not quality or safety. So choose a skill for the job in front of you, and read it before you install it.

## Read the leaderboard

| Rank and skill | Publisher | Installs |
|---|---|---|
| 1. `find-skills` | Vercel | 5.0M |
| 2. `agent-browser` | Vercel | 2.3M |
| 3. `hyperframes-cli` | HeyGen | 2.1M |
| 4. `hyperframes` | HeyGen | 2.1M |
| 5. `media-use` | HeyGen | 2.0M |

| Rank and skill | Publisher | Installs |
|---|---|---|
| 6. `grill-me` | Matt Pocock | 1.8M |
| 7. `hyperframes-registry` | HeyGen | 1.8M |
| 8. `grill-with-docs` | Matt Pocock | 1.5M |
| 9. `improve-codebase-architecture` | Matt Pocock | 1.4M |
| 10. `tdd` | Matt Pocock | 1.4M |

This is the **All Time** board on 31 December 2026. Counts come from anonymous telemetry in the `skills` CLI. Installing a whole repository reports every skill in it, which is why two publishers hold eight of the ten places. Each skill has a page at a predictable address:

```text
skills.sh/<owner>/<repo>/<skill>
skills.sh/mattpocock/skills/tdd
```

> **Gotcha:** All-time counts never expire. `hyperframes-animation` still ranks 25th with 1.0M installs, but its repository no longer ships it, so installing it fails.

## Install and manage skills

| Command | What it does |
|---|---|
| `npx skills add <repo> --list` | Shows a repo's skills, installs none |
| `npx skills add <repo> --skill <name>` | Installs the ones you name |
| `npx skills list` | Shows what is installed |
| `npx skills check` | Reports updates and local edits |
| `npx skills update <name>` | Updates one skill |
| `npx skills remove <name>` | Uninstalls it |

The CLI needs Node.js 22.20 or later. It installs into the current project by default; add `-g` to install for your user, and `-a claude-code` to target one agent. Each project install is recorded in `skills-lock.json` with its commit. Commit that file, and teammates restore the same versions with `npx skills install`.

```bash
npx skills add vercel-labs/skills \
  --skill find-skills -a claude-code
# → .claude/skills/find-skills/SKILL.md
# → skills-lock.json
```

> **Warning:** `npx skills update` replaces your local edits to a skill. Run `npx skills check` first: it marks an edited project skill as having local changes.

## Run a skill

| You do this | What happens |
|---|---|
| Describe the task | The agent matches a skill's `description` |
| Type `/tdd` | That skill runs by name |
| `npx skills use <repo>@<skill>` | Prints the prompt, installs nothing |

Only the name and description of each skill sit in the agent's context. The full text loads when the skill runs, so an unused skill costs little. The slash form shown here is Claude Code's; other agents have their own way to call a skill by name.

```bash
# Try a skill once, without installing it
npx skills use \
  vercel-labs/agent-skills@web-design-guidelines \
  | claude
```

> **Gotcha:** Some skills never start on their own. `grill-me`, `grill-with-docs`, and `improve-codebase-architecture` set `disable-model-invocation: true`, so nothing happens until you type the command.

## Vet a skill first

| Check | What to look for |
|---|---|
| `SKILL.md` and `scripts/` | Commands it runs, data it sends |
| Audits on the skill's page | Gen Agent Trust Hub, Socket, Snyk |
| Publisher | An official or known source |
| Installs | Be careful below 100 |

A high rank does not mean a clean audit. On 31 December 2026, only `grill-me`, `grill-with-docs`, and `tdd` passed all three audits. Five others had a Snyk warning, and `hyperframes-cli` and `media-use` failed Snyk with a critical rating. Read the reason before you decide: a browser skill gets a warning simply because it reads web pages.

```bash
# Accept only commits at least 7 days old,
# with a signature GitHub has verified
npx skills config set -g git.minimumAge 10080
```

> **Warning:** Setting `DISABLE_TELEMETRY=1` or `DO_NOT_TRACK=1` also turns off the audit check during `add`. Pass `--audit` to keep it. With `-y`, the CLI installs even a skill rated critical.

## 1. find-skills: search from your prompt

| You ask | It does |
|---|---|
| "Find a skill for Postgres" | Checks the leaderboard, then searches |
| "Is there a skill for PR review?" | Compares installs, source, and audits |
| "Install the second one" | Runs `add` after you confirm |

This skill teaches the agent to use the `skills` CLI for you. It prefers skills with 1,000 or more installs, treats search results as untrusted, and asks before it installs or updates anything. You can run the same search yourself, and `--owner` limits it to one GitHub account.

```bash
npx skills find postgres --owner supabase
# supabase/agent-skills@
#   supabase-postgres-best-practices
```

> **Tip:** If you are comfortable with `npx skills find`, you don't need this skill. It earns its place when you want the agent to suggest skills in the middle of a task.

## 2. agent-browser: a browser for your agent

| Command | Use it to |
|---|---|
| `agent-browser open <url>` | Open a page |
| `agent-browser snapshot -i` | List controls with refs like `@e3` |
| `agent-browser click @e3` | Act on a ref |
| `agent-browser a11y <url>` | Run an axe accessibility audit |
| `agent-browser vitals <url>` | Measure LCP, CLS, INP, and TTFB |

The agent reads the page as a compact accessibility tree instead of a screenshot, which costs far fewer tokens. Refs stop working after a navigation, so the agent takes a new snapshot. Ask for a result you can check: a flow to complete, a page to audit, or a bug to reproduce.

```bash
npm i -g agent-browser
agent-browser install   # downloads Chrome
npx skills add vercel-labs/agent-browser
```

```text
Use agent-browser on http://localhost:3000.
Sign up as a new user, then audit /settings
for accessibility. Use your own --session.
```

> **Gotcha:** The skill file is only a pointer. The real guide ships inside the CLI (`agent-browser skills get core`), so the skill does nothing useful until you install the CLI too.

## 3, 4, 5, 7. HyperFrames: video from HTML

| Skill | Its part of the job |
|---|---|
| `hyperframes` | Start here: rules and work loop |
| `hyperframes-cli` | Check, preview, and render commands |
| `media-use` | Music, voice, images, and captions |
| `hyperframes-registry` | About 450 ready-made blocks |

HyperFrames renders an HTML page to video, frame by frame. For a web developer that means launch clips, changelog videos, and animated charts built from HTML, CSS, and GSAP. Install all four together: the other three run their commands through a script in the `hyperframes` folder. Rendering also needs FFmpeg.

```bash
npx skills add heygen-com/hyperframes --skill \
  hyperframes hyperframes-cli \
  media-use hyperframes-registry
```

```text
/hyperframes make a 20-second launch video
for https://example.com. Use the site's real
screens, no voiceover. Stop at the preview.
```

> **Warning:** `media-use` can spend HeyGen credits, and its instructions tell the agent not to volunteer prices, so set a limit in your prompt. Usage reports are on by default; `npx hyperframes telemetry disable` turns them off.

## 6 and 8. grill-me and grill-with-docs

| Skill | Use it for | It leaves behind |
|---|---|---|
| `grill-me` | Any plan or decision | A shared understanding |
| `grill-with-docs` | A change to a codebase | `GLOSSARY.md` and ADRs |

Both make the agent interview you before it builds. It asks questions in numbered rounds, recommends an answer to each, and looks up facts in the code instead of asking you. Every question is worded so that "yes" accepts the recommendation, which lets you answer a round in one line. Nothing gets built until you confirm.

```text
/grill-with-docs add team billing to the app

# then answer a round like this:
1 yes. 2 yes. 3 no, bill per workspace.
```

> **Gotcha:** `grill-me` is one line that calls a separate skill, `grilling`. `grill-with-docs` calls `grilling` and `domain-modeling`. Install one alone and it has nothing to call, and the CLI does not warn you.

## 9. improve-codebase-architecture

| Step | What you get |
|---|---|
| Explore | A scan weighted to recently changed code |
| Report | HTML cards with before and after diagrams |
| Choose | You pick one candidate |
| Grill | Questions that settle its design |

The skill looks for **shallow modules**, where the interface is nearly as complex as the code behind it, and proposes merging them into deeper ones that are easier to test. It writes the report to your temp folder, not the repo. Name an area to keep the scan focused. This command installs all four of Matt Pocock's top-10 skills with the skills they call:

```bash
npx skills add mattpocock/skills --skill \
  grill-me grill-with-docs grilling \
  domain-modeling codebase-design \
  improve-codebase-architecture tdd
```

> **Tip:** Claude Code users can install the `mattpocock-skills` plugin from the official marketplace instead. It holds the whole set and updates itself. Use the plugin or the CLI, not both, or every skill appears twice.

## 10. tdd: tests worth keeping

| Rule | Why |
|---|---|
| Fail first, then pass | Proves the test can catch the bug |
| One test, one change | Each step learns from the last |
| Test at agreed **seams** | Public interfaces survive refactors |
| Refactor later | It belongs to the review step |

Before writing a test, the agent lists the seams (the public boundaries it wants to test) and asks you to confirm them. Its most useful rule bans **tautological tests**, which compute the expected value the same way the code does and so can never fail.

```js
import assert from "node:assert/strict";
const sum = (xs) => xs.reduce((a, b) => a + b, 0);

// Tautological: repeats the code's own logic
const same = [5, 7].reduce((a, b) => a + b, 0);
assert.equal(sum([5, 7]), same);

// Worth keeping: a value you worked out yourself
assert.equal(sum([5, 7]), 12);
```

## Honorable mentions: UI and design

| Skill | Repository | Use it for |
|---|---|---|
| `frontend-design` | `anthropics/skills` | A look that isn't a template |
| `web-design-guidelines` | `vercel-labs/agent-skills` | Auditing UI code |
| `emil-design-eng` | `emilkowalski/skills` | Motion and small details |
| `shadcn` | `shadcn-ui/ui` | Building with shadcn/ui |

`frontend-design` ranks 12th, just outside the top 10. Use it before you build, because it makes the agent plan colors, type, and layout for your subject. Use `web-design-guidelines` after: it checks files against rules for accessibility, focus, and forms, and reports each problem as `file:line`. `shadcn` has no slash command; it starts on its own, for example in a project with a `components.json`.

```text
/frontend-design pricing page for a bike shop

/web-design-guidelines src/pages/pricing.tsx
```

> **Warning:** `shadcn` runs `npx shadcn@latest` as soon as it loads, before the agent has read anything. That is why Socket fails it in its audit, even though the skill comes from the official shadcn/ui repository.

## Honorable mentions: code, data, and tests

| Skill | Repository | Use it for |
|---|---|---|
| `vercel-react-best-practices` | `vercel-labs/agent-skills` | 70 speed rules, by impact |
| `vercel-composition-patterns` | `vercel-labs/agent-skills` | Too many boolean props |
| `supabase-postgres-best-practices` | `supabase/agent-skills` | Schema, indexes, RLS |
| `playwright-cli` | `microsoft/playwright-cli` | Browser tasks and tests |
| `diagnosing-bugs` | `mattpocock/skills` | Hard bugs, slow code |
| `code-review` | `mattpocock/skills` | Reviewing a branch |

These start on their own when the task fits. `supabase-postgres-best-practices` covers Postgres on any host, not only Supabase. `diagnosing-bugs` makes the agent build a failing check for the bug before it guesses at a cause. `code-review` runs two reviews side by side: one against your coding standards, one against the original request. Snyk fails `playwright-cli` and `diagnosing-bugs` because both can bring passwords or tokens into the agent's context, so use test accounts with them.

```bash
npx skills add vercel-labs/agent-skills --skill \
  vercel-react-best-practices \
  vercel-composition-patterns \
  web-design-guidelines
```

> **Note:** `playwright-cli` and `agent-browser` do the same job. Choose `playwright-cli` if your tests already use Playwright, and install only one, so the agent doesn't have to pick.

## Combine them on one feature

| Stage | Skill | Result |
|---|---|---|
| Decide | `grill-with-docs` | Settled scope and terms |
| Build | `tdd` | Tests and code, step by step |
| See it work | `agent-browser` | The flow run in a real browser |
| Audit the UI | `web-design-guidelines` | A list of `file:line` fixes |
| Review | `code-review` | Standards and spec findings |

Start with this set and add a skill only when you keep repeating the same instruction. Install stack-specific skills per project rather than with `-g`, so a React skill never loads in a Go repository. When nothing on the board fits, write your own: `init` creates the file, and Anthropic's `skill-creator` helps you test and improve it.

```bash
npx skills init release-notes
# edit release-notes/SKILL.md, then:
npx skills add ./release-notes
```

## Further reading

- [skills.sh leaderboard](https://www.skills.sh/) — current ranks, plus trending and official lists
- [skills.sh security audits](https://www.skills.sh/audits) — audit results, in rank order
- [skills CLI reference](https://github.com/vercel-labs/skills/blob/main/docs/commands.md) — every command, flag, and source format
- [Agent Skills specification](https://agentskills.io) — the open `SKILL.md` format
