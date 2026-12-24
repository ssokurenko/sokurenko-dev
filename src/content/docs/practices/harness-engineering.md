---
title: AI Harness Engineering for Web Developers
description: How to build the setup around an AI agent so its work holds up — repo map, self-enforcing rules, readable checks, a bootable app, saved state, an independent evaluator, sandboxing, and measuring what helps.
cheatsheet:
  slug: harness-engineering
  section: practices
  summary: Build what surrounds the agent — a repo map, rules that enforce themselves, checks it can read, a bootable app, saved state, a separate judge and hard limits.
  topicVersion: "Dec 2026"
  verifiedAgainst:
    - label: OpenAI — Harness engineering, leveraging Codex in an agent-first world
      url: https://openai.com/index/harness-engineering/
    - label: Birgitta Böckeler — Harness engineering for coding agent users
      url: https://www.martinfowler.com/articles/harness-engineering.html
    - label: Anthropic — Effective harnesses for long-running agents
      url: https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents
    - label: Anthropic — Harness design for long-running application development
      url: https://www.anthropic.com/engineering/harness-design-long-running-apps
    - label: Anthropic — Building a C compiler with a team of parallel Claudes
      url: https://www.anthropic.com/engineering/building-c-compiler
    - label: Anthropic — How we contain Claude
      url: https://www.anthropic.com/engineering/how-we-contain-claude
    - label: Anthropic — Scaling Managed Agents
      url: https://www.anthropic.com/engineering/managed-agents
    - label: Anthropic — Quantifying infrastructure noise in agentic coding evals
      url: https://www.anthropic.com/engineering/infrastructure-noise
    - label: Anthropic — April 23 postmortem
      url: https://www.anthropic.com/engineering/april-23-postmortem
    - label: Claude — Agent harness design, 3 patterns
      url: https://claude.com/blog/harnessing-claudes-intelligence
    - label: OpenAI — Unrolling the Codex agent loop
      url: https://openai.com/index/unrolling-the-codex-agent-loop/
    - label: Zhang et al. — Stop comparing LLM agents without disclosing the harness (arXiv 2605.23950)
      url: https://arxiv.org/abs/2605.23950
    - label: Claude Code — Hooks reference
      url: https://code.claude.com/docs/en/hooks
    - label: Claude Code — Set up Bash sandboxing
      url: https://code.claude.com/docs/en/sandbox-setup
    - label: Claude Code — Sandbox environments
      url: https://code.claude.com/docs/en/sandbox-environments
  lastVerified: 2026-12-24
  difficulty: intermediate
  tags: [ai, agents, harness, claude-code, eslint, hooks, sandboxing, evals]
  related:
    - practices/ai-coding-agents
    - practices/testing-for-coding-agents
    - foundations/ai-agents
    - backend/claude-agent-sdk
    - tooling/claude-code-best-practices
    - practices/owasp-llm-agentic
---

## Mental model

An agent is a model plus a harness, and the harness is everything
except the model: instructions, tools, checks, saved state and limits.
You rarely control the model, so when an agent fails, don't just
retry; find what its surroundings were missing and add that. You need
both **guides**, which steer the agent before it acts, and **sensors**,
which check the result: with guides alone you never learn whether a
rule worked, and with sensors alone the agent repeats the same mistake.
Every part makes up for something the model can't do yet, so expect to
remove parts as models improve.

## The parts of a harness

| Part | Question it answers |
|---|---|
| Map | Where do I look, what are the rules? |
| Checks | Is this change correct? |
| Running app | Does it work for a user? |
| State files | What is done, what is next? |
| Evaluator | Is it good, not only green? |
| Limits | What can go wrong at worst? |

Claude Code, Codex and Cursor ship with a built-in harness: the loop,
the file tools, the system prompt. You build the outer layer, and it
lives in your repo. It can matter as much as the model: Claude Opus 4.5
scored 45.9% on SWE-bench Pro in a standard setup and 55.4% inside
Claude Code.

```text
AGENTS.md              map, about 100 lines
docs/                  layers, rules, plans
eslint.config.js       rules that say the fix
scripts/check.sh       every check, one command
scripts/init.sh        boot this branch's app
feature_list.json      what done means
.claude/settings.json  hooks that run the checks
.github/workflows/     same checks, final gate
```

## Let failures decide what to build

| What you see | What to add |
|---|---|
| Same rule broken twice | A lint rule or test |
| "Done", but the feature is broken | An end-to-end check |
| Wrong guess about a team decision | That decision, in `docs/` |
| Minutes lost starting the app | `scripts/init.sh` |
| New session forgets the plan | A state file |

Don't design a harness up front. One OpenAI team, whose agents wrote a
product of about a million lines, asked the same question after every
failure: "what capability is missing, and how do we make it both
legible and enforceable for the agent?" Start with a line in the docs.
When the agent ignores it, promote the rule into code. Keep a short
log, so you know later why each part exists.

```text
# docs/harness-log.md
Problem:  UI code imported db, 3 times
Missing:  the layer rule was only in our heads
Added:    no-restricted-imports in ESLint
Proof:    fails on the old diff, passes on main
Drop if:  a new model never trips it
```

## Write a map, not a manual

| Put it in | What belongs there |
|---|---|
| `AGENTS.md` | Commands, hard rules, links |
| `docs/` | Layers, domain rules, decisions |
| `docs/plans/` | Current plan, progress, choices made |
| A skill | Steps needed only for some tasks |
| Lint or tests | Anything a machine can check |

If it isn't in the repo, the agent doesn't know it. That includes the
Slack thread where you agreed on the pattern. But one giant
`AGENTS.md` fails too: it crowds out the task, buries the rules that
matter, and goes stale without anyone noticing. Keep it near 100 lines
of pointers, and let CI prove that the pointers work.

```bash
#!/usr/bin/env bash
# Every docs/ file in AGENTS.md must exist
bad=0
paths=$(grep -oE 'docs/[A-Za-z0-9_/-]+\.md' \
  AGENTS.md | sort -u)
for p in $paths; do
  [ -f "$p" ] && continue
  echo "ERROR AGENTS.md links to missing $p"
  bad=1
done
exit "$bad"
```

For what to write in the file itself, see
[Working with AI Coding Agents](/practices/ai-coding-agents/).

## Turn rules into errors that teach

| Rule | Enforce it with |
|---|---|
| UI never touches the database | `no-restricted-imports` |
| Files stay small | `max-lines` |
| Input is parsed at the edge | A Zod schema per route |
| Modules depend one way | A test over the import graph |

An agent copies whatever patterns it finds, good or bad, so boundaries
you would normally postpone pay off early. Enforce the boundary, not
the style inside it. Write each lint message as an instruction: the
agent reads it at the moment it can act on it, so say what to do
instead and where to read more.

```js
// eslint.config.js: add to your existing array
export default [{
  linterOptions: { noInlineConfig: true },
  files: ["src/ui/**"],
  rules: {
    "no-restricted-imports": ["error", {
      patterns: [{
        group: ["**/db/**"],
        message: "UI must not import db. " +
          "Call src/server/ instead. " +
          "See docs/layers.md.",
      }],
    }],
  },
}];
```

> **Gotcha:** An agent can pass lint by adding an `eslint-disable`
> comment. `noInlineConfig: true` makes ESLint ignore those comments.
> Review any change to the ESLint config itself.

## Write check output for the agent

| Do | Because |
|---|---|
| One line per passing check | Long output fills the context |
| Full logs in a file | The agent can search them later |
| Start failures with `ERROR` | Easy to find with `grep` |
| Offer a fast subset | The agent has no sense of time |

Give the agent one command that runs everything and says as little as
possible when all is well. The checks also define the goal: the agent
works toward whatever passes, so a weak test gets you a wrong solution
that is green. Add this script to `package.json` as `"check"`, so
people, agents and CI all run `npm run check`.

```bash
#!/usr/bin/env bash
# scripts/check.sh (add .check/ to .gitignore)
logs=.check; mkdir -p "$logs"; bad=0
step() {
  name=$1; shift
  if "$@" >"$logs/$name.log" 2>&1
  then echo "ok $name"; return; fi
  bad=1
  echo "ERROR $name: see $logs/$name.log"
  tail -n 15 "$logs/$name.log"
}
step lint npx eslint . --quiet
step types npx tsc --noEmit
step tests npx vitest run
exit "$bad"
```

## Run each check at the right moment

| When | Run | How |
|---|---|---|
| After each edit | Lint that file | `PostToolUse` hook |
| Before it stops | `npm run check` | `Stop` hook |
| Every PR | `npm run check`, e2e | CI |
| Weekly | Dead code, stale docs | Scheduled agent |

The earlier a problem shows up, the cheaper it is to fix, so put fast
checks next to the edit and slow ones in CI. The weekly row matters
too: OpenAI's team spent every Friday cleaning up "AI slop" until
background agents took over, opening small refactoring PRs. The hooks
below are for Claude Code.

```bash
#!/usr/bin/env bash
# scripts/lint-edit.sh: lint the edited file
file=$(jq -r '.tool_input.file_path // empty')
case "$file" in
  *.js|*.jsx|*.ts|*.tsx) ;;
  *) exit 0 ;;
esac
npx eslint --quiet "$file" >&2 || exit 2
```

```json
{ "hooks": {
  "PostToolUse": [{
    "matcher": "Edit|Write",
    "hooks": [{ "type": "command", "command":
      "bash scripts/lint-edit.sh" }]
  }],
  "Stop": [{
    "hooks": [{ "type": "command", "command":
      "npm run check >&2||{ echo no;exit 2; }"
    }]
  }]
} }
```

> **Gotcha:** Exit code 1 doesn't block the agent; only 2 does.
> Even exit 2 is ignored on `Stop` when stdout is empty and stderr
> contains `No such file`, as any `ENOENT` test failure does. That is
> why the hook prints `no`.

## Let the agent use the running app

| Give it | So it can |
|---|---|
| One port per worktree | Run beside other agents |
| Playwright or Chrome DevTools | Click, read the page, screenshot |
| A server log file | Find the stack trace |
| Seed data | Start from a known state |
| Traces and metrics | Check "under 800 ms" itself |

Without a browser, agents call a feature finished after unit tests or
a `curl`, even when it fails for a user. Anthropic saw a dramatic
improvement once the agent tested like a person would. A boot script
also saves every new session from working out how to start the app.

```bash
#!/usr/bin/env bash
# scripts/init.sh: boot app, log to .dev.log
set -euo pipefail
sum=$(pwd | cksum | cut -d' ' -f1)
export PORT=$((3000 + sum % 1000))
npm run dev > .dev.log 2>&1 &
for _ in $(seq 30); do
  if curl -sf "localhost:$PORT" >/dev/null; then
    echo "ready http://localhost:$PORT"
    exit 0
  fi
  sleep 1
done
echo "ERROR no answer on $PORT, see .dev.log"
tail -n 20 .dev.log; exit 1
```

> **Gotcha:** Next.js reads `PORT`, but Vite ignores it and starts on
> 5173. With Vite, run `npm run dev -- --port "$PORT"`.

## Keep long work on disk

| File | Holds |
|---|---|
| `feature_list.json` | Each feature, `passes: false` at first |
| `progress.md` | Done, tried, next |
| Git commits | Working states to return to |
| `scripts/init.sh` | How to start and smoke test |

A new session remembers nothing. On long jobs, agents fail in two ways:
they try to build everything at once and run out of context halfway, or
they see some progress and declare the job finished. So let the first
session write these files. Each later session reads them, checks that
the app still works, builds **one** feature, commits, and updates the
notes.

```json
[{
  "description": "Delete a project",
  "steps": [
    "Open /projects",
    "Click Delete on a project, then Confirm",
    "Reload: the project is still gone"
  ],
  "passes": false
}]
```

Anthropic uses JSON here because the model is less likely to rewrite it
than Markdown, and tells the agent to change only `passes`. You can
enforce that in a `Stop` hook, or in CI once `main` is fetched:

```bash
#!/usr/bin/env bash
# Only "passes" may differ from main
f=feature_list.json
rest() { jq -S 'map(del(.passes))'; }
if ! diff <(git show "main:$f" | rest) \
    <(cat "$f" 2>/dev/null | rest) >&2; then
  echo "Change only passes in $f. Undo:" >&2
  echo "git checkout main -- $f" >&2
  exit 2
fi
```

## Separate the builder from the judge

| Role | Job |
|---|---|
| Planner | Turns a short request into a spec |
| Builder | Builds one agreed piece |
| Evaluator | Uses the app and grades each line |
| You | Read the verdicts, fix the grading |

Agents praise their own work, even when it is mediocre. Making a
separate evaluator strict is much easier than making a builder
self-critical. Agree on testable criteria before any code is written,
then have a fresh agent check them in the running app.

```text
You are QA. You did not write this code.
Run scripts/init.sh and open the URL it prints.
For each line, act as a user, then write PASS or
FAIL, what you did and what you saw.

1. Delete asks for confirmation
2. Cancel keeps the project
3. Confirm removes it, also after a reload
4. Deleting someone else's project returns 403

One FAIL fails the build. Report every problem,
however small, with file and line if you can.
Do not edit files.
```

It isn't free. In one Anthropic test, a single agent took 20 minutes
and $9 and shipped a game maker whose games didn't work; planner,
builder and evaluator took 6 hours and $200, and the games ran. Use an
evaluator for work the model can't do reliably alone, not for every
change.

> **Gotcha:** An untuned evaluator finds a real bug, then talks itself
> into approving it. Read its logs, find verdicts you disagree with,
> and correct the prompt. Expect several rounds.

## Limit what a mistake can reach

| Limit | Stops |
|---|---|
| Sandbox or container | Changes outside the project |
| Network allowlist | Your data leaving |
| Secrets kept out of reach | Stolen credentials |
| Approval for one-way actions | Bad deploys, payments, deletes |

Approval prompts alone are weak: Claude Code users accepted about 93%
of them. In one internal test, a pasted prompt made Claude send AWS
credentials to an outside server in 24 of 25 runs, and only file and
network limits would have stopped it. Real limits also mean fewer
interruptions: sandboxing cut permission prompts by 84%. For Claude
Code, put this in `~/.claude/settings.json`:

```json
{ "sandbox": {
  "enabled": true,
  "failIfUnavailable": true,
  "allowUnsandboxedCommands": false,
  "network": {
    "strictAllowlist": true,
    "allowedDomains": ["registry.npmjs.org"]
  },
  "credentials": { "files": [
    { "path": "~/.npmrc", "mode": "deny" }
  ] }
} }
```

Treat each allowed domain as a way out, not only a way in: anything
that accepts uploads can receive your files.

> **Warning:** This sandbox covers shell commands only. File tools,
> hooks and MCP servers run outside it, and the docs say it isn't a
> security boundary. For unattended runs or code you don't trust, put
> the whole agent in a container or VM.

## Harness an agent in your own app

| Part | Rule |
|---|---|
| Loop | Cap turns and spend |
| Tools | Typed; denied unless listed |
| Results | Cut long output, say how to get more |
| Prompt | Fixed parts first, so caching works |
| Session log | Append-only, outside the process |
| Secrets | Added by a proxy, never in the sandbox |

The same ideas apply when you ship an agent to users. Start from an
existing loop such as the
[Claude Agent SDK](/backend/claude-agent-sdk/), then own the policy
around it. A typed tool like `refund_order` can be checked, logged and
approved; a raw shell command is only a string. Caches match exact
prefixes, so changing the tool list mid-session makes you pay full
price again. If the log lives outside the process, a crashed run can
resume from its last event.

```ts
type Call = { tool: string; input: unknown };
type Verdict = "run" | "ask" | "deny";

const policy: Record<string, Verdict> = {
  search_orders: "run", // read-only
  refund_order: "ask", // hard to undo
};
const gate = (c: Call): Verdict =>
  policy[c.tool] ?? "deny";

const cap = (out: string, max = 8_000) =>
  out.length <= max ? out : out.slice(0, max) +
    `\n[${out.length - max} chars cut. ` +
    "Narrow the query or ask for page 2.]";
```

## Measure it, then remove parts

| Rule | Why |
|---|---|
| Change one part at a time | Otherwise you can't tell what helped |
| Run each task several times | Results vary between runs |
| Keep CPU and memory equal | They moved one benchmark by 6 points |
| Doubt gaps under 3 points | Setup noise is that large |
| Retest on every new model | Old fixes turn into dead weight |

Harness changes can do harm without anyone noticing. A length limit
added to Claude Code's system prompt passed weeks of internal testing,
then turned out to cost 3% on a broader eval. Parts also expire:
Anthropic built context resets to keep Sonnet 4.5 going on long jobs,
and with Opus 4.5 they were dead weight. Keep a branch per
variant and compare pass rates on real tasks.

```bash
#!/usr/bin/env bash
# Same task and model, one part removed.
# run-task.sh: install, then run the agent
# grade.sh: exit 0 if the result is right
for v in full no-qa; do
  pass=0
  for _ in $(seq 10); do
    d=$(mktemp -d)
    git worktree add -q --detach "$d" "try/$v"
    (cd "$d" && bash scripts/run-task.sh &&
      bash scripts/grade.sh) >/dev/null 2>&1 &&
      pass=$((pass + 1))
    git worktree remove --force "$d"
  done; echo "$v: $pass/10"
done
```

> **Tip:** Ten runs only show big effects. 10/10 against 4/10 means
> something; 7/10 against 6/10 doesn't.

## Your first week

| Step | Done when |
|---|---|
| 1. `scripts/check.sh` | You trust its exit code |
| 2. `Stop` hook and CI | A red build can't merge |
| 3. `AGENTS.md` as a map | CI checks its links |
| 4. `init.sh` and a browser | It shows you the change working |
| 5. Sandbox or container | You know the worst case |
| 6. One fix per repeat failure | Your review comments stop repeating |

Take the steps in order; each one helps without the next. To find your
first rules, let an agent read your review history:

```text
Read the review comments on our last 20 merged
PRs. List each correction a human made more than
once. For each, propose the lint rule, test or
doc line that would have caught it. Don't write
code yet; I will choose.
```

> **Warning:** No harness reliably catches a misread bug report, a
> misunderstood request or a feature nobody needed. If you never said
> what correct means, no check can tell you. Spend the review time you
> save there.

## Further reading

- [OpenAI — Harness engineering](https://openai.com/index/harness-engineering/)
- [Birgitta Böckeler — Harness engineering for coding agent users](https://www.martinfowler.com/articles/harness-engineering.html)
- [Anthropic — Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [Anthropic — Harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps)
- [Anthropic — How we contain Claude](https://www.anthropic.com/engineering/how-we-contain-claude)
- [Claude — Agent harness design: 3 patterns](https://claude.com/blog/harnessing-claudes-intelligence)
- [Claude Code — Hooks reference](https://code.claude.com/docs/en/hooks)
- [Stop comparing LLM agents without disclosing the harness (arXiv 2605.23950)](https://arxiv.org/abs/2605.23950)
