---
title: Claude Code Best Practices
description: Getting reliable work out of Claude Code — prompts, CLAUDE.md, rules and skills, checks, hooks and permissions, modes, effort, subagents, cost, unattended runs and parallel sessions.
cheatsheet:
  slug: claude-code-best-practices
  section: tooling
  summary: What to tell Claude Code, what to enforce, and what to stop doing — prompts, CLAUDE.md, checks, hooks, modes, effort, cost and unattended runs.
  topicVersion: "2.1.355 (Dec 2026)"
  verifiedAgainst:
    - label: Claude Code — Best practices
      url: https://code.claude.com/docs/en/best-practices
    - label: Claude Code — Memory (CLAUDE.md, rules, AGENTS.md)
      url: https://code.claude.com/docs/en/memory
    - label: Claude Code — Skills
      url: https://code.claude.com/docs/en/skills
    - label: Claude Code — Goals
      url: https://code.claude.com/docs/en/goal
    - label: Claude Code — Hooks reference
      url: https://code.claude.com/docs/en/hooks
    - label: Claude Code — Permissions
      url: https://code.claude.com/docs/en/permissions
    - label: Claude Code — Permission modes
      url: https://code.claude.com/docs/en/permission-modes
    - label: Claude Code — Auto mode configuration
      url: https://code.claude.com/docs/en/auto-mode-config
    - label: Claude Code — Model configuration
      url: https://code.claude.com/docs/en/model-config
    - label: Claude Code — Prompt caching
      url: https://code.claude.com/docs/en/prompt-caching
    - label: Claude Code — Subagents
      url: https://code.claude.com/docs/en/sub-agents
    - label: Claude Code — Checkpointing
      url: https://code.claude.com/docs/en/checkpointing
    - label: Claude Code — Run programmatically
      url: https://code.claude.com/docs/en/headless
    - label: Claude Code — Worktrees
      url: https://code.claude.com/docs/en/worktrees
    - label: Claude Code — Commands
      url: https://code.claude.com/docs/en/commands
  lastVerified: 2026-12-22
  difficulty: intermediate
  tags: [claude-code, ai, agents, claude-md, hooks, permissions, workflow]
  related:
    - tooling/claude-code
    - practices/ai-coding-agents
    - practices/testing-for-coding-agents
    - backend/claude-agent-sdk
    - backend/mcp
---

## Mental model

Claude Code handles a plain prompt in a fresh session without setup;
configuration pays off only where your project holds something the repo
doesn't show. When a session goes wrong, look for the missing piece:
information, a check to run, an enforced rule, or a better default.
Instructions come in two kinds. The model weighs prompts, `CLAUDE.md`
and skills and usually follows them; the harness executes hooks, deny
rules and managed settings every time.

## Write prompts that add information

| Instead of | Write |
|---|---|
| "fix the login bug" | Symptom, where to look, what "fixed" means |
| "add a calendar widget" | The file to imitate and the limits |
| A description of a file or error | `@path`, a screenshot, piped output |
| "build the settings page" | "Be ambitious:" plus the states you expect |
| A half-formed idea | "Interview me, then write SPEC.md" |

Claude reads the repo faster than you can describe it, so spend the
prompt on what the repo lacks: the symptom users report, your preference
between two sound designs, the scope. Claude reads requests
conservatively and builds the smallest thing that fits, which is why
"be ambitious" still changes the result. A vague prompt is fine when you
are exploring.

```text
Users get a 401 after a tab sleeps overnight.
Look at token refresh in src/auth/. Write a
failing test that reproduces it, then fix it.
Keep the signature of useSession() unchanged.
```

When you don't know what you want yet, have Claude ask. Then build from
the spec in a fresh session, with a clean context and a written
definition of done.

```text
I want rate limiting on the public API but have
not thought it through. Interview me until you
could write the spec, then write it to SPEC.md.
```

## Put knowledge where it loads

| Where | Loads | Holds |
|---|---|---|
| `CLAUDE.md` | Every session | Commands, traps, team decisions |
| `CLAUDE.local.md` | Every session, for you only | Personal preferences |
| `.claude/rules/*.md` | With `paths:`, on matching files | Rules for one area |
| `.claude/skills/<name>/` | Description always, body on use | Release and incident steps |
| MCP server | Tool names always, data on call | Issue tracker, dashboards |

Before you write a line, ask whether Claude could find it by reading the
code, and whether it would look. If both are yes, leave it out: every
`CLAUDE.md` line takes attention on every task, so stay under 200 lines.
`/init` drafts the file and your job is mostly deleting. For outside
systems, prefer a CLI such as `gh`, which needs only a login. Run
`/context all` to see which memory files loaded.

```markdown
# Commands
- One test: `npm test -- src/cart.test.ts`
- Typecheck: `npm run typecheck`

# Traps
- src/v1/ still serves traffic; don't copy it
- Tests need REDIS_URL, see .env.example
- Prices are integer cents
```

Put procedures in a skill. `disable-model-invocation` keeps Claude from
starting one with side effects; this one runs only when you type
`/release`.

```markdown
---
name: release
description: Cut a release and push its tag.
disable-model-invocation: true
---
1. Stop unless on main with a clean tree.
2. Run `npm version minor`.
3. Run `git push --follow-tags`.
4. CI publishes. Never publish locally.
```

> **Gotcha:** By default Claude reads `AGENTS.md` only while the project
> has no `CLAUDE.md` or `CLAUDE.local.md`. Adding a personal
> `CLAUDE.local.md` therefore turns `AGENTS.md` off for you. Put
> `@AGENTS.md` in the file you add.

## Give Claude a check to run

| Check | Who decides it passed |
|---|---|
| "Run the auth tests until they pass" | Claude |
| `/goal <condition>` | A separate model, after every turn |
| `Stop` hook | Your script, after every turn |
| `/code-review` | A reviewer that never saw your conversation |
| `/verify` | Claude, by running the app and looking |

Claude stops when the work looks done. Give it something that returns
pass or fail (a test, an exit code, a fixture diff, a screenshot beside
the mockup) and it fixes its own mistakes before you see them. Ask for
the command and its output, because "all tests pass" is a claim you
would have to recheck. The `/goal` judge reads the conversation and runs
nothing, so state a condition that Claude's output can show.

```text
/goal `npm test -- auth` exits 0, lint is clean
```

```text
Use a subagent to review this diff against
SPEC.md. Report unmet requirements and untested
edge cases that affect correctness. Skip style.
```

Keep "skip style": a reviewer told to find problems always finds some.
A `Stop` hook in `.claude/settings.json` is the strictest form. Its
stderr goes back to Claude as the reason to keep working.

```json
{
  "hooks": {
    "Stop": [{ "hooks": [{
      "type": "command",
      "command":
        "npm run check >&2 || (echo no; exit 2)"
    }] }]
  }
}
```

> **Gotcha:** Only exit code 2 blocks. Drop the `exit 2` and a failed
> check exits 1, which Claude Code treats as a non-blocking error, so the
> turn ends anyway. Drop the `echo no` and stdout is empty, so exit 2 is
> ignored too whenever stderr contains `No such file`, as any `ENOENT`
> test failure does. After eight blocks in a row with no tool call
> between them, Claude Code ends the turn regardless.

## Enforce rules that have no exceptions

| Rule | Mechanism |
|---|---|
| Never read `.env` | Deny rule `Read(./.env)` |
| Never edit generated code | Deny rule `Edit(./src/gen/**)` |
| Always confirm a push | Ask rule `Bash(git push *)` |
| Format after every edit | `PostToolUse` hook |
| Block an edit on a condition | `PreToolUse` hook that exits 2 |
| Limit shell files and network | `/sandbox` |

Claude follows a `CLAUDE.md` line nearly every time. Where "nearly"
isn't enough, move the rule into configuration. Rules are checked deny,
then ask, then allow, so an allow rule can't carve an exception out of a
deny. A `Read` deny also covers `cat .env`, but not a script that opens
the file. Turn on `/sandbox` to apply it to those too.

```json
{
  "permissions": {
    "allow": ["Bash(npm test *)"],
    "ask": ["Bash(git push *)"],
    "deny": ["Read(./.env)", "Edit(./src/gen/**)"]
  }
}
```

Reach for a hook when the rule needs logic. This script freezes existing
migrations but lets Claude add new ones, which no path rule can express.

```bash
#!/bin/bash
# .claude/hooks/guard.sh (chmod +x)
f=$(jq -er '.tool_input.file_path') || exit 2
if [[ $f == */migrations/* && -e $f ]]; then
  echo "Frozen. Add a new migration." >&2
  exit 2
fi
```

```json
{ "hooks": { "PreToolUse": [{
  "matcher": "Edit|Write",
  "hooks": [{
    "type": "command",
    "command":
  "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.sh",
    "args": [],
    "onFailure": "block"
  }]
}] } }
```

Commit `.claude/settings.json` to apply rules to everyone in the repo;
`.claude/settings.local.json` and `~/.claude/settings.json` are yours
alone. Keep the set small, since every rule misfires sometimes and
needs an owner.

> **Gotcha:** A hook that crashes, times out or has the wrong path lets
> the action through. Set `"onFailure": "block"` (2.1.295 or later) on
> any `PreToolUse` hook that enforces policy.

## Choose a permission mode

| Mode | Runs without asking |
|---|---|
| `auto` | What a classifier model approves. For daily work |
| `manual` | Reads. For sensitive or unfamiliar code |
| `acceptEdits` | Reads, edits, `mkdir`, `mv`, `cp`. For edits you review |
| `plan` | Reads and exploring. For deciding before changing |
| `dontAsk` | Reads and pre-approved tools, denies the rest. For CI |
| `bypassPermissions` | Almost everything. For disposable containers |

`Shift+Tab` cycles modes and `--permission-mode` sets one at launch.
Approving every step by hand teaches you to click yes without reading,
so terminal and VS Code sessions start in auto. Its classifier blocks
actions such as `curl | bash`, production deploys and force pushes; after
three blocks in a row it goes back to asking you. If it keeps blocking
routine work, describe your setup in `~/.claude/settings.json`. Project
settings are ignored here, so a cloned repo can't loosen your rules.

```json
{
  "autoMode": {
    "environment": [
      "$defaults",
      "Source control: github.com/acme, all repos"
    ],
    "allow": [
      "$defaults",
      "Staging deploys are fine; resets nightly"
    ]
  }
}
```

> **Warning:** Keep `"$defaults"` in every list you set. Without it your
> entries replace the built-in ones, and in `soft_deny` that removes the
> blocks on force pushes and production deploys.

## Set model and effort

| Situation | Setting |
|---|---|
| Feature work with a clear scope | Default: Opus at `medium` |
| Flaky test, unfamiliar bug, schema change | `/effort high` or `xhigh` |
| Sketches, renames, quick back-and-forth | `/effort low` |
| Hard problem, worked through without you | `/effort max` |
| One tricky question mid-task | `ultrathink` in that prompt |
| Routine work for less | `/model sonnet` |

Effort is the main control for how hard Claude thinks. Raise it when
correctness hangs on cases that are easy to miss: Claude checks more of
them and verifies more before it answers. Avoid `max` on ordinary tasks,
where it tends to overthink and may do no better than `high`. A level
typed after `/effort` becomes that model's default for later sessions,
except `max`, which lasts for the current one. Launch flags set both for
a single session.

```bash
claude --effort high      # hunt a rounding bug
claude --model sonnet     # bump dependencies
```

> **Gotcha:** Each model has its own prompt cache, so switching `/model`
> deep into a session makes the next request re-read the whole
> conversation uncached. Switch at the start or right after `/clear`.

## Delegate to subagents for the right reason

| You want | Delegate? |
|---|---|
| Independent pieces done at once | Yes, they run in parallel |
| A long test log or wide search | Yes, the output stays out of your context |
| A review of code just written | Yes, it hasn't seen the reasoning |
| Work that builds on this conversation | Rarely, it must regather context |
| A smarter answer | No, it's the same model or a smaller one |

Claude delegates on its own, for example sending wide searches to the
built-in Explore agent, and subagents run in the background by default.
Ask for one when Claude didn't start it. Each sends its own requests
against your usage, so give simple jobs a cheap model and cap the reply.
The harness enforces `tools`, so the agent below can't edit anything.

```markdown
---
name: import-finder
description: Lists files that import a module.
tools: Read, Grep, Glob
model: haiku
---
Find every file that imports the given module,
including through re-exports. Reply with paths
and line numbers only, 30 lines at most.
```

Save it as `.claude/agents/import-finder.md`, then ask Claude to use it
by name.

## Steer the session

| Control | Effect |
|---|---|
| `Esc` | Stops the turn, keeps the context |
| `/rewind`, or `Esc` twice | Restores code, conversation or both |
| `/clear` | Starts over with an empty context |
| `/btw <question>` | Answers without adding to the history |
| `/rename <name>` | Lets `claude --resume <name>` find it later |

Watch the first minute and press `Esc` the moment Claude drifts. After
two failed corrections, stop correcting: the conversation now holds two
wrong attempts that Claude re-reads every turn. Run `/clear` and send one
prompt that includes what you learned.

```text
Fix the flaky cart test. It isn't timing: a
longer timeout and a fake clock both failed.
Two tests share one Redis key. Give each test
its own key prefix.
```

> **Gotcha:** Rewind restores files Claude changed with its edit tools in
> the main conversation. A file that only a Bash command touched, such as
> a codemod or `sed -i`, stays changed, and so do most subagent edits.
> Commit before a risky step.

## Keep context and cost down

| Command | Use it to |
|---|---|
| `/usage` | See where tokens went |
| `/context all` | See what fills the window |
| `/clear <name>` | Switch tasks; the name labels the old one |
| `/compact <focus>` | Continue the same task with less history |
| `/mcp` | Turn off servers you don't need |

Most current models have a 1M-token window and compact automatically, so
running out is rare. You still pay for what you keep: every request
sends the whole conversation, so three finished tasks are re-read on
every turn of the fourth. That history is discounted while the prompt
cache is warm, about an hour on a subscription and five minutes on an
API key. `/compact` must read everything it summarizes, so when you don't
need the history, `/clear` costs less.

```text
/compact keep the API changes and test commands
/clear oauth-migration
/resume oauth-migration
```

> **Tip:** Look for background work when usage climbs while you aren't
> typing. A `/loop`, a goal's check after each turn and running subagents
> all keep sending requests.

## Run Claude unattended

| Settle first | With |
|---|---|
| What done looks like | A goal, spec file or failing test |
| How it checks itself | Test suite, `Stop` hook, review step |
| What it may touch | `dontAsk`, allow rules, sandbox, worktree |
| What stops it | `--max-turns`, `--max-budget-usd` |
| Who signs off | A person, on a PR into a protected branch |

Nobody corrects a wrong assumption overnight, so answer all five before
you leave. `claude -p` runs one prompt and exits. It starts in Manual
mode, where any call that needs approval is denied unless you allow it.
`--bare` skips your hooks, skills, MCP servers and `CLAUDE.md`, and it
signs in with `ANTHROPIC_API_KEY` instead of your claude.ai login.

```bash
for f in $(cat files.txt); do
  claude --bare -p "Move $f to the v2 logger \
and commit. Reply OK or FAIL." \
    --permission-mode dontAsk \
    --allowedTools "Read" "Edit" \
      "Bash(git add *)" "Bash(git commit *)" \
    --max-turns 20 --max-budget-usd 2
done
```

Try three files, fix the prompt, then run the rest. For timers,
`/loop 15m <prompt>` repeats while the session stays open, and
`/schedule` creates a cloud task that runs with your laptop closed.

> **Warning:** Without `--bare`, `claude -p` runs a project's hooks and
> connects its MCP servers even in a folder you have never trusted, with
> no dialog. Read `.claude/` and `.mcp.json` before scripting against a
> repo you didn't write.

## Run sessions in parallel

| Need | Use |
|---|---|
| A second task in the same repo | `claude -w <name>` |
| `.env` in every worktree | `.worktreeinclude` |
| One mechanical change, many files | `/batch <instruction>` |
| Fresh eyes on new code | A second session, same checkout |
| One screen for background sessions | `claude agents` |

Give each task its own checkout so edits can't collide. `-w` creates a
git worktree under `.claude/worktrees/`, a fresh checkout with no
gitignored files and no installed dependencies. List the small files to
copy in `.worktreeinclude`, and keep the install command in `CLAUDE.md`
so Claude can run it. `/batch` splits a change into 5 to 30 units and
waits for you to approve the plan before it starts.

```bash
cat > .worktreeinclude <<'EOF'
.env
config/dev-credentials.json
EOF
claude -w feature-auth     # terminal 1
claude -w fix-flaky-cart   # terminal 2
```

> **Gotcha:** When you exit, Claude Code removes the worktree of an
> unnamed session if git sees no changes or new commits. Gitignored
> files don't count, so an edited `.env` or a local database goes with
> it. Copy those out first, or `/rename` the session to be asked.

## Habits to drop

| Old habit | Now |
|---|---|
| "IMPORTANT" and ALL CAPS | Plain wording, or a hook if it can't bend |
| "think harder", "be thorough" | `/effort`, or `ultrathink` for one turn |
| An architecture tour in `CLAUDE.md` | Only what the repo doesn't show |
| A subagent for a better answer | A subagent for parallel work or review |
| "Don't stop until it's done" | A check, `/goal` or a `Stop` hook |
| Rationing the context window | `/clear` between tasks, for focus and cost |

Most of these worked around something older models couldn't do reliably.
Current models follow a plainly worded line, and piling on emphasis makes
them over-apply it. If a line keeps getting missed, either the file has
grown too long or the line belongs in a hook.

```text
# Before
IMPORTANT!!! NEVER touch src/gen. THINK HARD.
The app has components/, lib/ and pages/.

# After
src/gen/ is generated. Run `npm run gen`.
```

> **Tip:** `/doctor prompt-audit` flags instructions written for older
> models, paths that no longer exist, and lines that contradict each
> other.

## Further reading

- [Best practices for Claude Code](https://code.claude.com/docs/en/best-practices)
- [How Claude remembers your project](https://code.claude.com/docs/en/memory)
- [Automate actions with hooks](https://code.claude.com/docs/en/hooks-guide)
- [Choose a permission mode](https://code.claude.com/docs/en/permission-modes)
- [Run Claude Code programmatically](https://code.claude.com/docs/en/headless)
- [Manage costs effectively](https://code.claude.com/docs/en/costs)
- [Set up Claude Code for your organization](https://code.claude.com/docs/en/admin-setup)
