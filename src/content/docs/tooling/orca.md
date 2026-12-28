---
title: Orca
description: The open-source desktop IDE for running coding agents in parallel — advantages, main window, shortcuts, worktrees, diff review, and the orca CLI.
cheatsheet:
  slug: orca
  section: tooling
  summary: Run Claude Code, Codex, and other agents side by side in git worktrees — Orca's advantages, main UI, shortcuts, and CLI commands.
  topicVersion: "1.4.324"
  verifiedAgainst:
    - label: Orca documentation
      url: https://orca.dev/docs
    - label: Orca — Your first 3-agent session
      url: https://orca.dev/docs/first-session
    - label: Orca — Tabs, panes & split layouts
      url: https://orca.dev/docs/model/tabs-panes-splits
    - label: Orca — Worktrees
      url: https://orca.dev/docs/model/worktrees
    - label: Orca — orca.yaml & .worktreeinclude
      url: https://orca.dev/docs/model/orca-yaml
    - label: Orca — CLI reference
      url: https://orca.dev/docs/cli/reference
    - label: Orca — Changelog
      url: https://orca.dev/changelog
  lastVerified: 2026-12-28
  difficulty: beginner
  tags: [ai, agents, ide, git, worktrees, cli]
  related: [tooling/claude-code, tooling/git, practices/ai-coding-agents]
---

## Mental model

Orca does not replace your coding agent; it gives each one a private desk. Every task gets its own **git worktree**: a separate folder and branch, with its own agent session, tabs, and browser. Agents can't overwrite each other's files, so you stop babysitting one agent and start comparing the results of several. A worktree isolates files, not permissions: every agent still runs as you.

## Why use Orca

| Advantage | What you get |
|---|---|
| Parallel agents | One branch and folder per task |
| Any CLI agent | Claude Code, Codex, and more |
| Your own plans | Your existing logins or keys |
| Built-in review | Comments sent as one batch |
| Scriptable | An `orca` CLI that agents can call |
| Open source | MIT; macOS, Windows, Linux |

Orca is not a model provider, a git replacement, or a hosted server. The workflow it makes cheap is the **race**: send one prompt to several agents, then ship the best diff. Where the agents agree, the change is usually straightforward; where they differ, you have found the parts to check closely.

```text
fix-login-race     Claude Code
fix-login-race-2   Codex
fix-login-race-3   Cursor CLI
# same prompt, same base ref, three diffs
```

## Install and first session

| Platform | Package |
|---|---|
| macOS 13.4+ | Homebrew cask or `.dmg` |
| Windows | x64 or ARM64 installer |
| Linux, self-updating | AppImage |
| Linux, manual updates | `.deb` or `.rpm` |

Install and sign in to your agent CLIs first, because Orca launches them with the login they already have. Then:

1. Click **Add project** and pick a local git checkout. Its default branch becomes the **base ref** that new worktrees start from.
2. Click **+** next to the repository, name the task, and check **Branch from**.
3. Pick an agent and send the prompt.
4. Repeat steps 2 and 3 for each extra agent.

```bash
# Use the full name: bare "orca" is another app
brew install --cask stablyai/orca/orca
```

> **Warning:** Orca launches agents with their permission-bypass flag by default, such as `--dangerously-skip-permissions` for Claude Code. To get prompts back, set **Settings → Agents → Agent permissions** to **Manual**.

## The main window

| Area | What it is for |
|---|---|
| Sidebar | Projects, with one card per worktree |
| Tabs and panes | Agents, files, diffs, browser |
| Source Control | Stage, commit, push, open a PR |
| Browser | Chromium, one per worktree |
| Status bar | Agent activity, usage, rate limits |

Drag a tab to a pane's right or bottom edge to split it. Each worktree remembers its own layout, so switching worktrees swaps every pane at once. Supported agents open either as a terminal or as **Chat UI**, a transcript with a composer; choose per agent in **Settings → Agents**.

```text
left pane      agent terminal or chat
top right      diff view
bottom right   browser on localhost:3000
```

Sidebar cards show what each agent is doing:

| Sidebar indicator | Meaning |
|---|---|
| Spinner | Working |
| Amber question mark | Waiting on you |
| Emerald dot | Done |
| Red dot | Blocked or failed |
| Gray dot | Idle |

Handle question marks first, since those agents are stalled until you answer.

> **Tip:** No indicator means Orca sees a plain shell. Start agents from Orca's agent picker instead of typing the command yourself, so their state is tracked.

## Keyboard shortcuts

| Navigate | macOS | Win / Linux |
|---|---|---|
| Jump Palette | `Cmd+K` | `Ctrl+K` |
| Next tab | `Cmd+Shift+]` | `Ctrl+Shift+]` |
| Reopen closed tab | `Cmd+Shift+T` | `Ctrl+Shift+T` |
| Toggle sidebar | `Cmd+B` | `Ctrl+B` |

The **Jump Palette** searches worktrees, open tabs, and PR numbers. Older profiles may still open it with `Cmd+J` or `Ctrl+Shift+J`. For the previous tab, use `[` instead of `]`.

| Act | macOS | Win / Linux |
|---|---|---|
| Split right | `Cmd+D` | `Ctrl+Shift+D` |
| Split down | `Cmd+Shift+D` | `Alt+Shift+D` |
| Chat or terminal | `Cmd+Shift+J` | `Ctrl+Shift+F11` |
| Floating terminal | `Cmd+Option+A` | `Ctrl+Alt+A` |
| Review note | `Cmd+Shift+A` | `Ctrl+Shift+A` |

The floating terminal opens over any worktree. Remap any shortcut in **Settings → Shortcuts**. Custom bindings live in `~/.orca/keybindings.json`.

> **Gotcha:** Orca's shortcuts win inside terminals by default, so on Windows and Linux tmux's `Ctrl+B` prefix toggles the sidebar. To fix it, set **Terminal shortcuts** to **Terminal first**.

## Worktrees and orca.yaml

| Item | What it controls |
|---|---|
| `scripts.setup` | Runs in each new worktree |
| `defaultTabs` | Tabs opened at creation |
| `sharedDirectories` | Ignored folders to link |
| `.worktreeinclude` | Ignored files to copy |
| **Sleep** (menu) | Stops agents, keeps files |

A new worktree is a clean checkout: no `node_modules`, no `.env`. Commit an `orca.yaml` at the repository root so every worktree sets itself up. By default the agent starts without waiting for setup; `wait-for-setup` changes that. These are real git worktrees, so plain `git` commands work inside them.

```yaml
# orca.yaml
scripts:
  setup: |
    npm ci
setupAgentStartupPolicy: wait-for-setup
defaultTabs:
  - title: Agent    # taken by the agent
  - title: Git status
    command: git status --short
worktree:
  sharedDirectories:
    - .cache        # must be gitignored
```

> **Gotcha:** Setup and tabs come from the **new worktree's** `orca.yaml`, but `.worktreeinclude` and `sharedDirectories` are read from the **primary checkout**. Editing those two on a feature branch changes nothing until the primary checkout has the edit.

## Review and ship

| Step | How |
|---|---|
| Comment on a line | **+** in the gutter, or `c` |
| Send all comments | **Send to agent** button |
| Next / previous change | `F7` / `Shift+F7` |
| Point at a UI bug | Browser → **Annotate** |
| Commit, push, PR | Source Control panel |

The diff compares the worktree with the ref it started from. Finish reading before you send: a batch gives the agent one coherent revision, while single comments make it swing back and forth. Comments stay pinned after the revision, so you can check each fix and click **Resolve**. **Annotate** does the same for a rendered page, sending the element's selector and, when a source map exists, its source file.

```text
auth.ts:42   Reuse the existing refresh lock.
auth.ts:57   Remove this retry; it hides the bug.
# Send to agent: one prompt, both comments
```

> **Warning:** Deleting a worktree removes its folder. Unmerged branches are kept for review, but uncommitted edits live only in that folder, so check the losing attempts before you delete them.

## CLI: worktrees and agents

| Command | What it does |
|---|---|
| `orca status` | Checks that Orca is reachable |
| `orca worktree create` | New worktree, optional agent |
| `orca worktree set` | Sets comment and status |
| `orca worktree rm` | Stops its agents, deletes it |
| `orca agent launch` | Agent in an existing worktree |
| `orca agent list` | Agents, state, session IDs |

The CLI drives the running app. Register it once in **Settings → General → Command line**. Most commands take a **selector** rather than a long ID: `active`, `branch:<name>`, `path:<dir>`, `issue:<n>`, or `id:<id>`. Outside an Orca worktree, add `--repo id:<repoId>` to say which repository you mean. Add `--json` whenever a script or agent reads the output.

```bash
orca status --json
orca worktree create --name fix-login \
  --branch fix-login --agent codex \
  --prompt "Investigate the flaky login test"
orca worktree set --worktree active \
  --comment "reproduced; testing fix" \
  --workspace-status in-progress
orca worktree show --worktree branch:fix-login
orca agent launch --agent claude \
  --prompt "Review the diff"
```

> **Gotcha:** On Linux the command is `orca-ide`, because GNOME's screen reader already owns `orca`. Plain `orca` works only in Orca's own terminals, and `command -v orca` can find the screen reader and look like success.

## CLI: terminals, files, browser

| Command | What it does |
|---|---|
| `orca terminal read` | Reads a terminal's output |
| `orca terminal send` | Types into a shell or REPL |
| `orca terminal wait` | Waits, e.g. until idle |
| `orca file diff <path>` | Opens a file's diff as a tab |
| `orca browser snapshot` | Page tree with refs |
| `orca browser click` | Clicks a ref like `@e3` |

These commands let an agent run a dev server, look at the page, and check its own work. Without `--terminal <handle>`, terminal commands target the active terminal in the current worktree. Browser refs expire when the page changes, so take a new snapshot after every navigation.

```bash
orca terminal create --worktree active \
  --title tests --command "npm test" --json
orca terminal read --screen --json
orca terminal wait --for tui-idle \
  --timeout-ms 30000 --json
orca file open-changed --mode diff
orca browser goto --url http://localhost:3000
orca browser snapshot --interactive
orca browser click --element @e3
orca browser screenshot
```

> **Gotcha:** `terminal send` is for shells and dev servers, not for talking to another agent. Use `orca orchestration send`, which delivers a message instead of typing into whatever the agent has open.

## Automate and scale out

| You want | Use |
|---|---|
| A prompt on a schedule | `orca automations` |
| Supervised workers | `orca orchestration` |
| Agents over SSH | **Settings → Remote hosts** |
| An always-on shared Orca | `orca serve` |
| A fresh machine per task | Cloud VM recipe |

Move an agent to another machine when your laptop is the limit: over SSH the agent runs remotely while you review locally, and it keeps going if you disconnect. For an agent with its own memory and schedule, add one under **Bots** in the sidebar. Create automations with `--disabled`, test them with `run`, then enable them. To teach your agents these commands, install the matching skill with `orca skills install --skill orca-cli`.

```bash
orca automations create \
  --name "Weekday triage" \
  --trigger weekdays --time 09:00 \
  --provider claude --workspace active \
  --prompt "Summarize new issues" \
  --disabled --json
orca automations run <automationId>
orca automations edit <automationId> --enabled
```

> **Note:** Orchestration and Cloud VMs are still marked experimental, so expect their flags to change. `orca skills get orchestration` prints the guide that matches your installed version.

## Further reading

- [Orca documentation](https://orca.dev/docs) — overview and every guide
- [Your first 3-agent session](https://orca.dev/docs/first-session) — the race workflow, step by step
- [CLI reference](https://orca.dev/docs/cli/reference) — every command, flag, and selector
- [orca.yaml reference](https://orca.dev/docs/model/orca-yaml) — keys, limits, and copy rules
- [Orchestration](https://orca.dev/docs/cli/orchestration) — supervised workers and decision gates
- [Ways to run Orca](https://orca.dev/docs/ways-to-run) — local, SSH, server, or Cloud VM
- [Troubleshooting](https://orca.dev/docs/troubleshooting) — fixes for agents, SSH, and the CLI
