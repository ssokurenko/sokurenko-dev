---
title: Claude Duet
description: Anthropic's proactive work agent — setup, approvals, routines, and use cases for developers and professionals.
cheatsheet:
  slug: claude-duet
  section: tooling
  summary: Claude Duet, the agent that messages you first — connectors, approvals, rules, routines, and practical uses for developers.
  topicVersion: "GA (Dec 2026)"
  verifiedAgainst:
    - label: Get started with Claude Duet
      url: https://support.claude.com/en/articles/17631495-get-started-with-claude-duet
    - label: Claude Duet product page
      url: https://claude.com/product/claude-duet
    - label: Install and use Claude Duet for Mac
      url: https://support.claude.com/en/articles/18942477
    - label: Work has a new rhythm with Claude Duet
      url: https://claude.com/resources/articles/claude-duet-waitlist-lifted
    - label: How to use Link by Stripe with Claude Duet
      url: https://support.claude.com/en/articles/17666484
  lastVerified: 2026-12-11
  difficulty: beginner
  tags: [ai, claude, anthropic, agents, productivity]
  related: [tooling/claude-code, backend/mcp]
  video:
    youtube: YAc3yEd2PKU
    title: "Claude Duet: Set It Up, Delegate Real Work, Stay in Control"
---

## Mental model

The Claude app waits for you to ask; Claude Duet comes to you first. It runs on its own computer in the cloud on top of your Claude account — same memory, skills, and connectors — and keeps working after you close the app. Treat it like a colleague with standing access to your tools: you decide what it may touch, and it asks before anything important leaves your hands.

## Access and setup

| Item | Value |
|---|---|
| Plans | Pro, Max, Ultra, Team |
| Enterprise | Private beta, via sales |
| Apps | iOS, Android, Mac, `claude.ai/duet` |
| Default model | Claude Opus 5.5 |
| Extra cost | None; uses plan limits |

Duet left research preview on December 10, 2026, and is available in more than 150 countries. Eligibility follows the country your paid plan is billed in. On Team, an owner enables it under Organization settings, Products, Claude Duet.

To start: install the app, sign in with your Claude account, connect your email, calendar, and daily apps, then tell it what you need. Apps already connected to Claude carry over.

> **Gotcha:** Plans billed in the UK, Switzerland, or the EEA have no access yet, even on Max. Free plans have none either.

## Threads, channels, and tabs

| Surface | Purpose |
|---|---|
| Main thread | One running conversation |
| Channels | Separate topics, shared memory |
| Tasks tab | Shared to-do list and history |
| Make tab | Finished files to review |

You message Duet the way you'd message a person: type or send a voice message. Start a channel per stream of work — a client, a launch — so the main thread stays readable. Tasks needing your input are highlighted in Tasks; Duet posts in the main thread when a task is done or needs a decision.

```text
Pull together a brief on this company
before my 2 pm meeting.
```

> **Tip:** Channels share one memory, so a fact you teach in one channel is known in all of them.

## Connectors, plugins, and the browser

| Need | How Duet does it |
|---|---|
| App with a connector | Uses the connector |
| Site with no connector | Its own cloud browser |
| Domain workflow | A plugin |
| Payment | Link or Shop Pay (US) |

Duet works with apps connected in Claude — Gmail, Google Calendar, Drive, Slack, HubSpot, QuickBooks, and more; the marketplace lists over 15,000 connectors and plugins. You start every connection yourself and can disconnect any app at any time. Where no connector exists, it drives a cloud browser you can watch and take over.

> **Gotcha:** Disconnecting stops future access only. What Duet already read can stay in chats, tasks, and memory — reset memory if that matters.

## Approvals and rules

| Action | Asks first? |
|---|---|
| Read, search, draft | No |
| Draft save, no-guest event | No |
| Sensitive message | Yes, an approval card |
| Payment | Yes, even with a rule |
| Scheduled routine | Not always |

An approval card shows Duet's recommendation; pick **Allow once** for one action. For repeats, set a standing rule in plain words, or edit it under Settings, Rules. If you can't answer, Duet finishes the rest of the task and brings the approval back later.

```text
You can post release notes to #eng-updates
without asking me first.
```

> **Warning:** Routines run on their own and don't always ask first; auto mode only checks important actions. Scope a routine as tightly as you'd scope a cron job.

## Routines, briefs, and usage

| Work | Counts against |
|---|---|
| Chat with Duet | 5-hour and weekly limits |
| Brief, check-ins | Weekly limit only |
| Large jobs, Fable 5.2 | Same, but faster |

Each morning Duet sends a brief with your priorities, quick decisions, and meeting prep, then checks your apps every few hours. Ask for reminders or recurring work in plain language. At a usage limit, the brief and check-ins pause until reset; to save usage, turn them off or select **Pause all scheduled tasks**.

```text
Every Friday at 3 pm, list what I
committed to this week.
```

> **Gotcha:** Duet checks accounts on intervals, not in real time. Don't rely on it for an alert that needs you within minutes.

## Use cases for web developers

| Goal | Hand Duet |
|---|---|
| Ship from a meeting | Transcript, then a prototype |
| Delegate code | A new Claude Code session |
| Keep a project current | Post updates to it |
| Track issues | The Linear connector |
| Stakeholder view | A dashboard in Make |

Duet coordinates your other Claude work: it can start a Claude Code session, message an existing one, or post an update in a project. It asks before messaging a session or project unless you always allow it, and auto mode checks each message. Official examples include prototyping web apps and prototyping a website update from a meeting transcript.

```text
From yesterday's design-review transcript,
open a Claude Code session on the web repo
and prototype the pricing-page changes.
Post the summary in the Launch channel.
```

> **Note:** Duet can't message classic projects, and a session on your own computer may first require you to limit the chat to trusted devices.

## Use cases for professionals

| Goal | Example request |
|---|---|
| Inbox triage | Clear what I don't need to read |
| Billing | Draft reminders for unpaid invoices |
| Meeting prep | Brief on a company before 2 pm |
| Forecasting | A financial model in a spreadsheet |
| Follow-ups | Track what I promised to send |

Larger jobs come back as reviewable files — a research brief, financial model, slide deck, or dashboard — in the Make tab. Ask for drafts, not sends: Duet can email from connected accounts with your approval, but it cannot call or text other people. When it gives a number, it cites the source email, file, or sheet when that helps.

```text
Check Stripe for unpaid invoices and draft
reminder emails for me to approve.
```

> **Warning:** Some actions are off-limits even with approval: trading securities, moving money between accounts, and accessing someone else's account.

## The Mac app

| Capability | Detail |
|---|---|
| Requires | Apple silicon, macOS 26.5+ |
| Folders | Read and search only |
| Computer use | Beta, off by default |
| Voice call | Control-Command-T |
| Remote use | One Mac, from your phone |

Add folders under Settings, This Mac; Duet can search and read them but not change them. Computer use lets it see, click, and type in apps you allow, and needs Accessibility and Screen Recording permissions. On other Macs, use `claude.ai/duet`.

> **Gotcha:** System and source-code folders can't be added. Point Claude Code, not Duet, at your repositories.

## Privacy and safety

| Control | Where |
|---|---|
| Connected apps | Claude settings |
| Rules | Settings, Rules |
| Chat search | Settings, Your Claude |
| Pause background work | Pause all scheduled tasks |
| Delete Duet data | Turn off Claude Duet |

Email and web pages can carry instructions meant to mislead Duet — prompt injection. It treats what it reads as information, but no defense is perfect, which is why consequential actions wait for you. Passwords go through a separate on-device form, kept out of the chat.

> **Gotcha:** When you hand the cloud browser back, Duet can read unsubmitted text and reuse sign-ins and cookies from your session. Sign out of accounts it shouldn't keep using first.

## Further reading

- [Get started with Claude Duet](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet) — access, approvals, limits, data deletion
- [Claude Duet product page](https://claude.com/product/claude-duet) — features, FAQ, Duet versus Claude
- [Install and use Claude Duet for Mac](https://support.claude.com/en/articles/18942477) — folders, computer use, voice
- [Launch announcement](https://claude.com/resources/articles/claude-duet-waitlist-lifted) — what changed at general availability
- [How usage limits work](https://support.claude.com/en/articles/11647753-how-do-usage-and-length-limits-work) — five-hour and weekly limits
