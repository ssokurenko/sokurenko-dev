---
title: pstack
description: Lauren Tan's (poteto) skill stack for coding agents — poteto-mode, playbooks, principles, multi-agent review, and verification you can trust.
cheatsheet:
  slug: pstack
  section: tooling
  summary: poteto's pstack for Cursor and Claude Code — poteto-mode, playbooks, 24 principles, arena/swarm/interrogate, and proof-first verification.
  topicVersion: "0.15.51"
  verifiedAgainst:
    - label: cursor/plugins — pstack README
      url: https://github.com/cursor/plugins/tree/main/pstack
    - label: pstack — poteto-mode SKILL.md and playbooks
      url: https://github.com/cursor/plugins/tree/main/pstack/skills/poteto-mode
    - label: pstack — user guide
      url: https://github.com/cursor/plugins/blob/main/pstack/docs/guide/README.md
    - label: pstack — create-verification-skill SKILL.md
      url: https://github.com/cursor/plugins/blob/main/pstack/skills/create-verification-skill/SKILL.md
    - label: pstack — maintain-verification-skill SKILL.md
      url: https://github.com/cursor/plugins/blob/main/pstack/skills/maintain-verification-skill/SKILL.md
  lastVerified: 2026-12-09
  difficulty: intermediate
  tags: [ai, agents, skills, cursor, claude-code, verification]
  related: [tooling/claude-code, practices/ai-coding-agents, foundations/ai-agents]
  video:
    youtube: dHa35UjWVNY
    title: "pstack: Make Your Coding Agent Prove Its Work"
---

## Mental model

pstack does not make the model smarter; it makes the agent's work **checkable**. Each skill encodes a failure Lauren Tan kept seeing — agents guessing at causes, declaring success without evidence, piling code on a wrong premise — as a fixed procedure with a required output. You stop reviewing the agent's code line by line and start reviewing its _evidence_: the repro, the root cause, the failing-then-passing run. Trust is earned per task, by proof, not granted to the model.

## Install and set up

| Harness | Command |
|---|---|
| Cursor | `/add-plugin pstack` |
| Claude Code | `/plugin install pstack@cursor-plugins` |
| Pick models | `/setup-pstack` |
| Not sure what to run | `/poteto-help` |

pstack is an open-source (MIT) plugin in the `cursor/plugins` repository, authored by Lauren Tan (@poteto). In Claude Code you add the marketplace first, and every command gets the `pstack:` prefix. Run `/setup-pstack` once: it assigns a model per role (search, code, judgment, reviewers) and writes them to a rules file every later skill reads.

```bash
/plugin marketplace add cursor/plugins
/plugin install pstack@cursor-plugins
/pstack:setup-pstack
# → ~/.claude/rules/pstack-models.md
```

> **Gotcha:** Claude Code leaves auto-update **off** for third-party marketplaces, so your copy silently falls behind. Enable it under `/plugin` → marketplaces → `cursor-plugins`, or run `claude plugin update pstack@cursor-plugins`.

## poteto-mode: the entry point

| You type | pstack does |
|---|---|
| `/poteto-mode <task>` | Matches a playbook, runs it |
| `/poteto-help` | Suggests a skill; does no work |
| Goal + done check | What the prompt should contain |

`/poteto-mode` is the default for any non-trivial task. It restates your goal and the smallest change, picks a playbook, copies its steps into the todo list, and calls other skills as the steps need them. The guide's one rule: give the agent **a goal and a checkable outcome**, then stop micromanaging.

```text
/poteto-mode the export writes duplicate rows
when a retry lands mid-run. repro first, then
fix and verify.
```

> **Gotcha:** `poteto-mode` sets `disable-model-invocation: true` — the agent never enters it on its own. If you don't type the command, you get the plain harness behavior, not pstack's.

## Playbooks

| Playbook | Shape of the work |
|---|---|
| Bug fix | Repro → root cause → fix → re-verify |
| Investigation | Read-only; explain, no PR |
| Feature | Trace → architect → build → verify |
| Opening a PR | Small commits, fixed PR template |
| Babysit / Shipping | Drive PR to green, then land |

There are 22 playbooks (`skills/poteto-mode/playbooks/*.md`), also covering perf issues, refactoring, prototypes, trace and runtime forensics, evals, autonomous runs, and session pickup. Each ends with a fixed reply shape. Bug fix, for example, must report what broke, the root cause, the fix, and the verification — with failing-then-passing output pasted verbatim. Every code playbook ends in Opening a PR, whose body has six headings in order:

```text
## Why
## What changed
## Scope
## Tradeoffs      (rejected alternatives only)
## Blast Radius
## Verification
```

> **Note:** In the Bug fix playbook "inconclusive" is not a pass, and the failing repro is committed _before_ the fix, so history proves the bug existed.

## Principles

| Group | Examples |
|---|---|
| Core (10) | laziness-protocol, attack-the-premise |
| Architecture (6) | model-the-domain, type-system-discipline |
| Verification (5) | prove-it-works, fix-root-causes |
| Delegation (2) | guard-the-context-window |
| Meta (1) | encode-lessons-in-structure |

The 24 principles are separate skills named `principle-<name>`. Playbooks cite them; the agent must **name each principle that shaped a decision** in its reply, and may cite only ones whose file it actually read this session. Three carry most of the weight:

- **laziness-protocol** — smallest change that solves it; fewer lines beat elegant boilerplate.
- **fix-root-causes** — fix the first place the system went wrong, not where the symptom showed. Guards, retries, and swallowed errors usually _hide_ bugs.
- **attack-the-premise** — when two fixes sharing one premise both fail, stop patching and test the premise directly.

> **Tip:** encode-lessons-in-structure is the meta-rule: a mistake the agent repeats becomes a lint, flag, or script — not another line in a prompt.

## Understand before changing

| Skill | Answers |
|---|---|
| `/how` | How a subsystem works, today |
| `/why` | Why it was built so, from history |
| `/recall` | Current-state brief on a topic |
| `/blast-radius` | What else a change could break |
| `/teach` | how + why, diagram by diagram |

`/how` reads the code; `/why` reads the record — commits and PR discussions — and cites authors' claims, marks its own inferences, and states gaps. Keeping the two apart stops the agent from inventing a motivation from code alone. `/blast-radius` runs before a small change, not after it breaks something.

```text
/pstack:how does the retry queue dedupe jobs?
/pstack:why does export bypass the cache?
```

## Design with many agents

| Skill | Pattern |
|---|---|
| `/architect` | Fix types and call sites first |
| `/arena` | N attempts → pick base → graft |
| `/swarm` | N workers → one report |
| `/interrogate` | Models try to break a diff |

These fan work out to subagents. **arena** runs the same task N ways, has a judge from another vendor score them against a 3–6 point rubric, keeps one as the base, and grafts in the best parts of the losers. **swarm** splits one job into slices; each worker returns `PASS`, `ISSUES`, or `BLOCKED` with evidence. **interrogate** is adversarial review of the branch diff: a finding counts only if a command proves it, and it reports without fixing.

> **Gotcha:** arena and interrogate assume reviewers from **different model families**. With every role on one vendor, the judges share the author's blind spots and agree too easily — set mixed models in `/setup-pstack`.

## Verification: prove it works

| Proof | Not proof |
|---|---|
| Driving the real app | "It compiles" |
| Reading the actual value | The agent's own report |
| Captured, kept evidence | Cached output, file mtimes |

**prove-it-works** is the core rule: verify against the real artifact before declaring done, and when a check fails, suspect the observation before the system. The reply rule follows: "Never hand the human a check you could run." `/create-verification-skill` turns this into project infrastructure — it interviews the repo and generates a local `verify-<app>` skill that can launch, health-check, drive, capture evidence from, and clean up your app.

```text
.claude/skills/verify-<app>/
  SKILL.md   Launch · Doctor · Drive ·
             Evidence · Cleanup · Helpers
  features/
    README.md        feature map
    <feature>.md     how to reach + drive it
```

> **Warning:** A verify skill drifts as the app changes, and a stale one "passes" by driving screens that no longer exist. Run `/maintain-verification-skill` periodically; it re-drives every feature live and opens at most one PR of proven fixes. For a number (latency, size), run `/benchmark-checklist` before you trust it.

## Autonomy and improving the stack

| Situation | Rule |
|---|---|
| Reversible work | Proceed, then present |
| Force-push, deploy, delete data | Always pause and ask |
| Long or overnight run | `/show-me-your-work` decision log |
| Repeated mistake | `/reflect` or `/correct` |

**never-block-on-the-human** treats you as an asynchronous supervisor: the agent proceeds on reversible work and lets you course-correct, but every irreversible write still needs confirmation. **guard-the-context-window** routes bulk reading to subagents, because a full context degrades reasoning. To improve pstack itself, `/reflect` mines the session for lessons and proposes edits to existing skills — it waits for approval and never pushes. `/sharpen` rewrites a prompt to be deeper before you send it, and `/automate-me` drafts your own `-mode` skill from how you work.

> **Tip:** poteto-mode labels each claim measured, inferred, or guess. Read the label first: a "guess" is a prompt to ask for evidence, not a fact.

## Further reading

- [pstack README (cursor/plugins)](https://github.com/cursor/plugins/tree/main/pstack) — install, skills table, principle list
- [pstack user guide](https://github.com/cursor/plugins/blob/main/pstack/docs/guide/README.md) — ten pages from setup to overnight runs
- [poteto-mode playbooks](https://github.com/cursor/plugins/tree/main/pstack/skills/poteto-mode/playbooks) — the exact steps each task type runs
- [pstack explained (The Neuron)](https://www.theneuron.ai/explainer-articles/pstack-explained-lauren-tans-system-for-trustworthy-ai-agents/) — background on why it exists
