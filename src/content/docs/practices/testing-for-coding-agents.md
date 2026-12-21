---
title: Testing for Coding Agents
description: Giving coding agents checks they can run themselves — what makes a check usable, unit, integration and end-to-end tests, flake-proofing, property-based tests, TLA+ model checking, hooks that guard the suite, and bootstrapping an e2e suite.
cheatsheet:
  slug: testing-for-coding-agents
  section: practices
  summary: Checks an agent can run, read and not cheat — spec-by-example unit tests, real-service integration, e2e journeys, properties, TLA+ and hooks.
  topicVersion: "Dec 2026"
  verifiedAgainst:
    - label: Claude Code — Best practices
      url: https://code.claude.com/docs/en/best-practices
    - label: Claude Code — Hooks reference
      url: https://code.claude.com/docs/en/hooks
    - label: Claude — Building verification loops in Claude Code with skills
      url: https://claude.com/blog/building-verification-loops-in-claude-code-with-skills
    - label: Anthropic — Finding bugs with Claude and property-based testing
      url: https://www.anthropic.com/research/property-based-testing
    - label: Playwright — Best practices
      url: https://playwright.dev/docs/best-practices
    - label: Playwright — Locators
      url: https://playwright.dev/docs/locators
    - label: fast-check — README
      url: https://github.com/dubzzz/fast-check
    - label: Hypothesis — Documentation
      url: https://hypothesis.readthedocs.io/
    - label: PostgreSQL — Aggregate functions (json_agg)
      url: https://www.postgresql.org/docs/current/functions-aggregate.html
    - label: TLA+ — The TLA+ Home Page (Leslie Lamport)
      url: https://lamport.azurewebsites.net/tla/tla.html
    - label: TLA+ tools (TLC model checker)
      url: https://github.com/tlaplus/tlaplus
  lastVerified: 2026-12-20
  difficulty: intermediate
  tags: [testing, ai, agents, claude-code, e2e, property-based-testing, tla-plus, hooks]
  related:
    - practices/testing-strategy
    - practices/ai-coding-agents
    - tooling/playwright
    - tooling/vitest
    - tooling/claude-code
  video:
    youtube: V-TbfD-B5Wk
    title: "Testing for Coding Agents: Let the Agent Find Its Own Bugs"
---

## Mental model

An agent stops when its code **looks** right. Give it a check it can run
on its own, and a failure becomes something it reads and fixes before
you ever see the diff — instead of you finding the bug, describing it
and waiting for another attempt. You can review one agent's diffs by
hand, but not ten at once: the checks you trust decide how much work,
and how many agents, you can safely hand off.

## What makes a check agent-usable

| Property | Means | Fails it |
|---|---|---|
| One step | One command, no manual setup | "Log in, start the API, then run" |
| Binary | Exit code says pass or fail | A report someone must interpret |
| Informative | Says expected vs actual | `Test failed` |
| Deterministic | Same code, same result, every run | Passes if you re-run it |
| Fast | Cheap enough to run many times | An hour-long suite runs once, last |

**Deterministic** means the result depends only on the code, never on
timing, order or the network; a test that sometimes passes and
sometimes fails on unchanged code is **flaky**, and an agent learns to
re-run it until green. An **informative** failure — "expected total
$30, got $30.30" — tells the agent where to look; "test failed" makes
it guess. Type checkers, linters and builds already meet all five, so
turn them on first. They catch small mistakes but cannot say whether
the app does the right thing — that is the job of tests.

```bash
# The agent's whole contract: one command,
# exit code 0 means the work is done.
npm run check
# check = tsc --noEmit && eslint . && vitest run
echo $?  # 0 = pass, anything else = fail
```

> **Tip:** Put the exact commands in `CLAUDE.md` (or `AGENTS.md`): the
> full check, how to run one test file, and any env var integration
> tests need. The agent cannot use a check it does not know exists.

## Unit tests: pin the spec with examples

| Practice | Why |
|---|---|
| Give inputs and outputs, not prose | Nothing left to interpret |
| Include the boundary value | "Over" and "or more" differ only there |
| Test first, watch it fail | A test that never failed may check nothing |
| Bug fix: reproduction test first | Proves the fix is what turned it green |

A **unit test** checks one small piece, such as a function, in
isolation — fast, but passing units do not prove the app works. When
an agent writes both code and test from the same misreading, both are
wrong in the same direction and the test passes. Ask for "10% off
orders over $100" and it may write `total >= 100` plus a test that $100
gets the discount. One line of examples — "$100 costs $100, $101 costs
$90.90" — removes the guess. **Red-green** means: run the new test and
see it fail (red), then implement until it passes (green). A
**reproduction test** does the same for a bug: it fails on today's
code, so a later pass proves the fix.

```ts
import { expect, test } from 'vitest'

// Spec: 10% off orders OVER $100. Cents.
const total = (cents: number) =>
  cents > 10_000
    ? Math.round(cents * 0.9) : cents

test.each([
  [10_000, 10_000], // $100.00: no discount
  [10_100, 9_090], //  $101.00: pays $90.90
])('total(%i) is %i', (input, expected) => {
  expect(total(input)).toBe(expected)
})
// With `>=` instead of `>`, the agent reads:
// expected 9000 to be 10000
```

> **Gotcha:** A test the agent wrote and never saw fail proves only
> that the code does what the agent believed. Ask it to show the red
> run — the failing output — before the implementation.

## Integration tests: where the pieces meet

| Seam bug | Example |
|---|---|
| Rename not migrated | Code uses `customerId`, column is still `user_id` |
| Timezone drift | Stored as UTC, read back as local time |
| `null` vs empty list | API sends `null`, client calls `.map()` |
| Invalid query, missing constraint | Only a real database rejects it |

An **integration test** checks that your pieces work together — API
and database, service and queue. It finds bugs that belong to neither
side alone, so it must use the **real** thing where it can: Postgres in
a container rejects a bad query that a mocked database happily
accepts. Replace only what you do not control. A **mock** is a stand-in
that returns canned answers; a **fake** is a small working version (an
in-memory mailer); **test mode** is the provider's own sandbox, such as
a payment API that accepts test card numbers. Prefer test mode, then a
fake behind your own adapter.

```ts
import { expect, test } from 'vitest'
import pg from 'pg'

// Real Postgres from `docker compose up db`
const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
})

test('no orders: [] not null', async () => {
  const { rows } = await db.query(
    `SELECT coalesce(json_agg(o), '[]') AS orders
     FROM orders o WHERE o.user_id = $1`, [999])
  expect(rows[0].orders).toEqual([])
})
```

> **Gotcha:** Postgres `json_agg` over zero rows returns `NULL`, not
> `[]`. A unit test with a mocked repository returns whatever you
> told it to and never sees this; only the real database does.

## End-to-end tests: the contract you hand over

| Rule | Why |
|---|---|
| "Don't change the test, make it pass" | The test is the spec, not the code |
| Start with journeys worth waking up for | Sign-up, log-in, purchase |
| Then add how they fail | Payment declined, item out of stock |
| Assert at more than one point | Harder to special-case one screen |

An **end-to-end (e2e) test** drives the running app through a real
browser the way a user would — find a product, add it to the cart, pay.
A **user journey** is one such goal from start to finish. Because the
test knows nothing about the implementation, the agent can rewrite the
cart, switch state libraries or restructure the API and still be judged
only on "a user can buy a product". That makes e2e tests the way to
delegate a large change: agree on what the user can do, leave the how
to the agent. You only know about the journeys you test, so start with
the ones you would want to be paged for at night.

```ts
import { test, expect } from '@playwright/test'

test('buyer can buy a mug', async ({ page }) => {
  const by = (r: 'button' | 'link', n: string) =>
    page.getByRole(r, { name: n })
  await page.goto('/products/mug')
  await by('button', 'Add to cart').click()
  await by('link', 'Cart').click()
  await by('button', 'Pay').click()
  await expect(page.getByText('Total: $12.00'))
    .toBeVisible() // check 1: the total
  await by('link', 'Orders').click() // check 2
  await expect(page.getByText(/Mug/))
    .toBeVisible()
})
```

> **Warning:** Hard to cheat is not impossible. An agent can hardcode
> `$12.00` or special-case the test user. Checking the order history as
> well as the confirmation page forces the order to be real.

## Making e2e tests reliable

| Technique | Means |
|---|---|
| Seeded data | Each test creates its own user and records |
| Reliable selectors | Find "Add to cart" by role and label, not CSS |
| Hermetic environment | App, database and mocks all run locally |
| Parallel runs | Safe only once no data is shared |
| Wait for a condition | Not for a fixed number of seconds |

Slow, flaky e2e suites are mostly a sign of too little investment.
**Seeded data** means every test starts from a known state it set up
itself, so no test depends on one that ran before it. A **reliable
selector** finds elements the way a user does — by role and visible
label — so a CSS refactor does not break the test. **Hermetic** means
the test depends on nothing outside itself: no shared staging server,
no live third party. A fixed `sleep(2000)` is too short on a slow CI
machine and wasted time on a fast one; wait for what the user waits
for. Treat every flaky test as a bug: teams learn to ignore a flaky
suite, and an agent cannot tell a flake from a real failure.

```ts
import { test as base } from '@playwright/test'

// Each test gets its own freshly seeded user
type Seed = { email: string }
export const test = base.extend<Seed>({
  email: async ({ request }, use) => {
    const email = `u-${crypto.randomUUID()}@t.io`
    await request.post('/test/seed', {
      data: { email },
    })
    await use(email)
  },
})
// Never page.waitForTimeout(2000) in a test:
// await expect(locator).toBeVisible() retries
```

## Property-based tests

| Pattern | Property, for example |
|---|---|
| Round trip | `load(save(cart))` equals `cart` |
| Boundary | Total and stock are never negative |
| Idempotence | Processing a webhook twice = once |
| Consistency | Fast version agrees with a slow, known-good one |

A **property** is a rule that must hold for every input, such as "a
cart total is never below zero". Instead of hand-picking cases, a
library — fast-check for TypeScript, Hypothesis for Python — generates
hundreds of random inputs, including ones you would not think of: an
empty cart with a coupon, a coupon worth more than the order. The agent
cannot fit its code to inputs it never sees. On failure the library
**shrinks** the input to the smallest case that still fails, which you
can paste straight into the agent's prompt. **Idempotence** means doing
an operation twice has the same effect as doing it once. Look for
properties in pricing, permissions, parsing and dates.

```ts
import * as fc from 'fast-check'

type Line = { cents: number; qty: number }
const sum = (ls: Line[]) =>
  ls.reduce((s, l) => s + l.cents * l.qty, 0)
// Bug: a coupon can push the total below zero
const total = (ls: Line[], coupon = 0) =>
  sum(ls) - coupon

const line = fc.record({
  cents: fc.nat(10_000), qty: fc.nat(5) })
fc.assert(fc.property(fc.array(line), fc.nat(),
  (ls, coupon) => total(ls, coupon) >= 0))
// Fails: [[],1] = no items, 1-cent coupon
```

> **Gotcha:** One property is rarely enough. `total = () => 0` is never
> negative either. Pair it with "with no coupon, the total is the sum of
> price × quantity", which the constant fails at once.

## TLA+: check the design before the code

| Term | Means |
|---|---|
| Spec | The design as states and allowed steps |
| Invariant | What must hold in every reachable state |
| Model checker (TLC) | Tries every ordering of steps, in a small model |
| Counterexample trace | The step sequence that breaks the invariant |

**TLA+** is a language for describing concurrent and distributed
designs; the **TLC** model checker explores every order in which steps
can interleave and reports one that breaks an invariant. Take a job
queue: a worker claims a job, and if the worker seems dead, its claim
**expires** and another worker takes the job. If the first worker was
merely slow, both finish and the customer is billed twice — a bug
regular tests rarely hit, because it needs one specific ordering. The
fix is a **fencing token**: number every claim, and have billing reject
any claim number older than the latest.

```text
\* Worker finishes and bills the customer
Finish(w, j) ==
  /\ held[w][j] > 0
  /\ held[w][j] = epoch[j] \* fence: newest only
  /\ billed' = [billed EXCEPT ![j] = @ + 1]
  ...
NoDoubleBill == \A j \in J : billed[j] <= 1

\* Without the fence, TLC (3 workers, 2 jobs):
\*   Claim(w1,j1) -> Expire(j1) -> Claim(w2,j1)
\*   -> Finish(w1,j1) -> Finish(w2,j1)
\*   Invariant NoDoubleBill is violated.
```

The checker knows nothing about your code, only the model, so carry
the same rules into code as property-based tests or assertions. Agents
write and maintain specs well, but you must confirm the spec says what
you meant: have the agent explain each rule in plain language, then
break the design on purpose — remove the fence — and make sure TLC
complains. Worth it only where several actors touch the same state and
mistakes are costly: payments, locking, retries, device sync.

## Hooks: make the checks unskippable

| Mechanism | Effect |
|---|---|
| `CLAUDE.md` line | An instruction; can be skipped |
| `PreToolUse` hook, exit 2 | Blocks the edit, stderr goes to Claude |
| `Stop` hook, exit 2 | Claude keeps working instead of finishing |
| CI plus required review | Catches what hooks cannot see |

A **hook** is a script Claude Code runs automatically at a lifecycle
event, whatever the agent decides. Two matter here: one that stops the
agent editing e2e tests without asking, and one that runs the test
command when Claude finishes a turn. Exit code 2 is the "no": on
`PreToolUse` it blocks the tool call, on `Stop` it sends Claude back to
work with your stderr as the reason. Claude Code ends the turn anyway
after eight consecutive `Stop` blocks with no tool call in between. If
the full e2e suite is too slow for every turn, run the few most
important journeys and leave the rest to CI.

```bash
#!/usr/bin/env bash
# .claude/hooks/protect-e2e.sh  (PreToolUse,
# matcher "Edit|Write"). Input JSON on stdin.
f=$(jq -r '.tool_input.file_path // ""')
case "$f" in
  */tests/e2e/*)
    echo "Blocked: $f is an e2e test." >&2
    echo "Ask the user before changing it." >&2
    exit 2 ;;
esac
exit 0
```

> **Gotcha:** The guard only sees Claude's file-editing tools. A shell
> command such as `sed -i` or `git checkout` can still rewrite a test.
> Run the suite in CI and require human review for changes under the
> e2e folder, for example with a `CODEOWNERS` entry.

## Bootstrapping an e2e suite with an agent

| Step | Ask the agent to |
|---|---|
| 1–2 | List critical journeys from the code; review it with you |
| 3–4 | Set up Playwright; pass one complex journey with seeded data |
| 5 | Add the other journeys one by one, each made to pass |
| 6 | Run in a real browser; find elements by label like a user |
| 7 | Put the command in `CLAUDE.md`; add the two hooks |

Reviewing the list is the step everything rests on: code shows what the
app can do, not what the business cares about, so add what matters,
cut what does not, and confirm each journey's expected behavior is
intended and not a bug. Make the first journey a complex one, like
checkout, to solve log-in, seeding and third-party services once, and
read that test closely — it becomes the pattern for the rest. When a
new test fails, ask whether the test or the app is wrong before
anything changes; you will find real bugs. Once a test passes, break
the feature on purpose and make sure the test goes red.

```text
Read this codebase and list the user journeys
that would cost us money or users if broken.
For each: steps, expected result, and how it
can fail. Do not write tests yet. I will
review the list first.
```

Knowledge that lives in someone's head — "touch date handling and
billing breaks" — does not exist for an agent. Each time you catch
something you would have tested by hand, turn it into a test once. With
critical paths covered, hand over large changes and check the result;
without them, keep changes small and read the diff. Tests still cannot
judge whether a feature is worth building, whether the UI feels right,
whether code stays maintainable, or whether it is secure.

## Further reading

- [Claude Code — Best practices](https://code.claude.com/docs/en/best-practices)
- [Claude Code — Hooks reference](https://code.claude.com/docs/en/hooks)
- [Building verification loops in Claude Code with skills](https://claude.com/blog/building-verification-loops-in-claude-code-with-skills)
- [Anthropic — Finding bugs with Claude and property-based testing](https://www.anthropic.com/research/property-based-testing)
- [Playwright — Best practices](https://playwright.dev/docs/best-practices)
- [fast-check on GitHub](https://github.com/dubzzz/fast-check)
- [Hypothesis documentation](https://hypothesis.readthedocs.io/)
- [Leslie Lamport — The TLA+ Home Page](https://lamport.azurewebsites.net/tla/tla.html)
