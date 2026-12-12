---
title: Claude Code Extensions
description: The Claude Code extension layer — CLAUDE.md and memory, rules, skills and slash commands, subagents, settings and permissions, hooks, MCP servers and plugins — with copy-paste templates.
cheatsheet:
  slug: claude-code-extensions
  section: tooling
  summary: CLAUDE.md, rules, skills, subagents, settings, hooks, MCP and plugins — where each file lives, when it loads, and a template for each.
  topicVersion: "Claude Code 2.1.346"
  verifiedAgainst:
    - label: Claude Code — Extend Claude Code
      url: https://code.claude.com/docs/en/features-overview
    - label: Claude Code — How Claude remembers your project
      url: https://code.claude.com/docs/en/memory
    - label: Claude Code — Skills
      url: https://code.claude.com/docs/en/skills
    - label: Claude Code — Subagents
      url: https://code.claude.com/docs/en/sub-agents
    - label: Claude Code — Settings
      url: https://code.claude.com/docs/en/settings
    - label: Claude Code — Permissions
      url: https://code.claude.com/docs/en/permissions
    - label: Claude Code — Hooks guide
      url: https://code.claude.com/docs/en/hooks-guide
    - label: Claude Code — Hooks reference
      url: https://code.claude.com/docs/en/hooks
    - label: Claude Code — MCP
      url: https://code.claude.com/docs/en/mcp
    - label: Claude Code — Create a plugin
      url: https://code.claude.com/docs/en/plugins/create
    - label: Claude Code — Install plugins
      url: https://code.claude.com/docs/en/plugins/install
  lastVerified: 2026-12-12
  difficulty: intermediate
  tags: [claude-code, ai, agents, claude-md, skills, hooks, mcp, plugins]
  related:
    - tooling/claude-code
    - practices/ai-coding-agents
    - backend/mcp
    - backend/claude-agent-sdk
---

## Mental model

Every extension is one of two kinds. CLAUDE.md, rules, skills and
subagent prompts are _instructions_: they cost context and the model
weighs them like any other request. Settings, permissions and hooks are
_configuration_: the harness applies them whether or not Claude agrees,
and they cost no context. MCP servers connect outside systems, and
plugins package all of it for another repo. Choose by two questions:
when must it load, and must it hold every time?

## Pick the extension

| When this happens | Add |
|---|---|
| Claude gets a convention wrong twice | A line in `CLAUDE.md` |
| Guidance only for part of the tree | A `.claude/rules/` file |
| You retype the same prompt or playbook | A skill, run as `/name` |
| A side task floods the conversation | A subagent |
| It must happen every time | A hook or a permission rule |
| Claude needs a system it cannot see | An MCP server |

Add extensions as these triggers appear, not up front. When a second
repo needs the same setup, package it as a plugin. `~/.claude/` holds
your personal copies of the same files for every project; user MCP
servers live in `~/.claude.json`.

```text
CLAUDE.md                always loaded
CLAUDE.local.md          yours, gitignored
.mcp.json                shared MCP servers
.claude/
  settings.json          team settings, hooks
  settings.local.json    yours, gitignored
  rules/testing.md       scoped instructions
  skills/deploy/SKILL.md runs as /deploy
  agents/reviewer.md     a subagent
  hooks/guard            hook scripts
```

> **Tip:** Run `/context all` to see what each file and server costs
> in tokens, and `/memory` to open every instruction file that loaded.

## CLAUDE.md and memory

| File | Who it is for |
|---|---|
| `~/.claude/CLAUDE.md` | You, in every project |
| `./CLAUDE.md` or `./.claude/CLAUDE.md` | The team, committed |
| `./CLAUDE.local.md` | You, this project, gitignored |
| `~/.claude/projects/<project>/memory/` | Claude's own auto memory |

Files from your working directory up to the root load at launch and
are concatenated, not overridden; a subdirectory's CLAUDE.md loads when
Claude touches a file there. Keep each file under 200 lines. `@path`
imports split a long file into topic files, up to four hops deep, but
imported files load in full, so they organize rather than save context.
Auto memory is Claude's own notes; the first 200 lines or 25 KB of
`MEMORY.md` load each session, and `/memory` toggles it.

```markdown
# my-app
Developer notes hub. Next.js, Prisma, Tailwind 4.

## Context
- @context/project-overview.md
- @context/coding-standards.md
- @context/ai-interaction.md
- @context/current-feature.md

## Commands
- Dev: `npm run dev` · Build: `npm run build`
- Lint: `npm run lint` (must pass before commit)
```

> **Gotcha:** Claude reads `AGENTS.md` only when no `CLAUDE.md`,
> `.claude/CLAUDE.md` or `CLAUDE.local.md` exists from your directory
> upward. Adding a personal `CLAUDE.local.md` silently drops a team's
> `AGENTS.md`; import it with `@AGENTS.md` to keep both.

## Rules: instructions scoped by path

| Frontmatter | Loads |
|---|---|
| none | Every session, like `CLAUDE.md` |
| `paths: ["src/api/**/*.ts"]` | When Claude works on a match |
| file in `~/.claude/rules/` | Every project on your machine |

Rules split CLAUDE.md into one topic per file under `.claude/rules/`,
found recursively. A rule with `paths` costs nothing until Claude reads
or edits a matching file, which makes it the right home for
language- or directory-specific conventions.

```markdown
---
paths:
  - "src/api/**/*.ts"
  - "tests/api/**"
---
# API rules
- Validate every request body with Zod.
- Return errors as `{ error: { code, message } }`.
- Never call the database from a route handler.
```

> **Gotcha:** `paths` is the only field a rule reads, and if the YAML
> does not parse, Claude Code drops the frontmatter and loads the rule
> in every session. Run `claude --debug` to see the parse error.

## Skills and slash commands

| Location | Runs as |
|---|---|
| `.claude/skills/<name>/SKILL.md` | `/name`, project |
| `~/.claude/skills/<name>/SKILL.md` | `/name`, all projects |
| `.claude/commands/<name>.md` | `/name`, older format |
| `<plugin>/skills/<name>/SKILL.md` | `/plugin:name` |

Custom slash commands are now skills; old `.claude/commands/` files
still work. Claude sees each skill's `description` every session and
loads the body when you type `/name` or the task matches. In the body,
`$ARGUMENTS` (or `$0`, `$1`) takes what you typed after the name, and
`` !`cmd` `` runs a shell command and inlines its output first.

```markdown
---
description: Run the feature workflow
argument-hint: "[feature-name]"
disable-model-invocation: true
allowed-tools:
  - Bash(git switch -c feature/*)
  - Bash(npm run build)
---
Current branch: !`git branch --show-current`
1. Record goals in context/current-feature.md
2. Run `git switch -c feature/$ARGUMENTS`
3. Implement; `npm run build` must pass
4. Ask before committing (conventional commits)
5. Mark it Completed and add it to History
```

> **Tip:** Set `disable-model-invocation: true` on any skill with side
> effects. Claude can no longer start it on its own, and its
> description leaves the context entirely.

## Subagents

| Field | Purpose |
|---|---|
| `name`, `description` | Required; description drives delegation |
| `tools` | Allow-list; omit to inherit all |
| `model` | `haiku`, `sonnet`, `opus`, or `inherit` |
| `skills` | Skills preloaded in full at start |
| `isolation: worktree` | Work in a temporary git worktree |

A subagent is a Markdown file in `.claude/agents/` or
`~/.claude/agents/` whose body becomes its system prompt. It starts
with a fresh context, reads what it needs, and returns only a summary,
so a noisy search or test run never fills your conversation. Claude
delegates when the description matches; name it to force it.

```markdown
---
name: reviewer
description: Reviews the branch diff for bugs.
  Use proactively after code changes.
tools: Read, Grep, Glob, Bash
model: haiku
---
Review `git diff main...HEAD`.
Report only correctness and security bugs,
each with file:line and a one-line fix.
Skip style.
```

> **Gotcha:** Name clashes resolve in opposite directions. A project
> subagent beats your personal one of the same name, but your personal
> skill beats the project's. Rename rather than rely on shadowing.

## Settings and permissions

| File | Scope |
|---|---|
| `~/.claude/settings.json` | You, every project |
| `.claude/settings.json` | Team, committed |
| `.claude/settings.local.json` | You, this project |
| managed settings | Organization; overrides the rest |

For a single key, the highest level wins: managed, then `--settings`,
then local, project, user. Lists such as `permissions.allow` merge
across files instead. Permission rules are checked deny, then ask, then
allow, and the first match decides.

```json
{
  "permissions": {
    "defaultMode": "acceptEdits",
    "allow": [
      "Bash(npm run *)",
      "Bash(git diff *)"
    ],
    "deny": ["Read(./.env)", "Bash(git push *)"]
  },
  "env": { "NODE_ENV": "development" }
}
```

> **Gotcha:** An allow rule cannot carve an exception out of a deny
> rule. With `Bash(aws *)` denied, `Bash(aws s3 ls)` in allow still
> blocks, however specific it is.

## Hooks

| Event | Fires |
|---|---|
| `PreToolUse` | Before a tool call; can block it |
| `PostToolUse` | After a tool call succeeds |
| `UserPromptSubmit` | Before Claude sees your prompt |
| `Stop` | When Claude finishes a turn |
| `SessionStart` | When a session starts or resumes |

A hook runs a script, HTTP call, MCP tool, prompt or subagent at an
event, with the event's JSON on stdin. `matcher` filters by tool name:
`Edit|Write` is an exact list, anything with other characters is a
regex. Exit 0 makes no decision; exit 2 blocks the action and sends
stderr to Claude as the reason.

```json
{"hooks": {"PreToolUse": [{
  "matcher": "Edit|Write",
  "hooks": [{
    "type": "command",
    "args": [],
    "command":
      "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard"
  }]
}]}}
```

```bash
#!/bin/bash
# .claude/hooks/guard (chmod +x): no .env edits
f=$(jq -r '.tool_input.file_path // ""')
case "$f" in
  *.env|*.env.*)
    echo "Blocked: $f is protected" >&2
    exit 2 ;;  # block; stderr goes to Claude
esac
exit 0       # no decision: normal permissions
```

> **Gotcha:** An `Edit|Write` hook never sees `Bash`, so Claude can
> still change `.env` with `sed` or `echo >`. Pair the hook with deny
> rules, or the sandbox, for commands.

## MCP servers

| `--scope` | Stored in | Shared |
|---|---|---|
| `local` (default) | `~/.claude.json`, this project | No |
| `project` | `.mcp.json` in the repo | Yes, commit it |
| `user` | `~/.claude.json`, all projects | No |

MCP servers give Claude tools for systems it cannot otherwise reach:
a database, a browser, a tracker. Only tool names load at start; full
schemas load on use. A cloned repo cannot approve its own `.mcp.json`
servers, so each person approves them once in an interactive session.

```bash
claude mcp add --transport http --scope project \
  notion https://mcp.notion.com/mcp
claude mcp add --transport stdio playwright \
  -- npx -y @playwright/mcp@latest
claude mcp list   # status of every server
```

```json
{
  "mcpServers": {
    "notion": {
      "type": "http",
      "url": "https://mcp.notion.com/mcp"
    }
  }
}
```

> **Gotcha:** An entry with a `url` but no `type` is read as a stdio
> server and skipped. Hand-written remote entries need
> `"type": "http"`, `"sse"` or `"ws"`.

## Plugins

| Path in the plugin | Holds |
|---|---|
| `.claude-plugin/plugin.json` | Manifest: name, version |
| `skills/<name>/SKILL.md` | Skills, run as `/plugin:name` |
| `agents/*.md` | Subagents |
| `hooks/hooks.json` | Hooks, same shape as settings |
| `.mcp.json` | MCP servers |

A plugin bundles skills, subagents, hooks and MCP servers into one
installable unit for other repos or other people. Its skills are
namespaced, so two plugins never collide. Test with `--plugin-dir`
before you publish to a marketplace.

```bash
claude plugin validate ./my-plugin
claude --plugin-dir ./my-plugin   # this session
# inside a session, after editing files:
/reload-plugins
# install from Anthropic's marketplace:
claude plugin install \
  commit-commands@claude-plugins-official
```

> **Gotcha:** Only `plugin.json` goes inside `.claude-plugin/`. Put
> `skills/` or `agents/` there and the plugin loads without them.

## Further reading

- [Extend Claude Code: which feature when](https://code.claude.com/docs/en/features-overview)
- [CLAUDE.md, rules and auto memory](https://code.claude.com/docs/en/memory)
- [Skills](https://code.claude.com/docs/en/skills)
- [Subagents](https://code.claude.com/docs/en/sub-agents)
- [Hooks reference](https://code.claude.com/docs/en/hooks)
- [Connect tools via MCP](https://code.claude.com/docs/en/mcp)
- [Create a plugin](https://code.claude.com/docs/en/plugins/create)
- [Settings files and precedence](https://code.claude.com/docs/en/settings)
