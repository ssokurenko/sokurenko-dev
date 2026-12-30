---
title: Site Reliability Engineering (SRE)
description: Reliability targets, error budgets, monitoring, Prometheus alerts, toil, safe releases, overload, capacity, disaster recovery, troubleshooting and on-call — with the gotchas.
cheatsheet:
  slug: site-reliability-engineering
  section: practices
  summary: Run services by error budget — SLIs, golden signals, alerts, toil, safe releases, overload, capacity, recovery, on-call and launch reviews.
  topicVersion: "2026"
  verifiedAgainst:
    - label: Google SRE Book — Introduction and tenets
      url: https://sre.google/sre-book/introduction/
    - label: Google SRE Book — Embracing Risk
      url: https://sre.google/sre-book/embracing-risk/
    - label: Google SRE Book — Service Level Objectives
      url: https://sre.google/sre-book/service-level-objectives/
    - label: Google SRE Book — Eliminating Toil
      url: https://sre.google/sre-book/eliminating-toil/
    - label: Google SRE Book — Monitoring Distributed Systems
      url: https://sre.google/sre-book/monitoring-distributed-systems/
    - label: Google SRE Book — Being On-Call
      url: https://sre.google/sre-book/being-on-call/
    - label: Google SRE Book — Effective Troubleshooting
      url: https://sre.google/sre-book/effective-troubleshooting/
    - label: Google SRE Book — Handling Overload
      url: https://sre.google/sre-book/handling-overload/
    - label: Google SRE Book — Addressing Cascading Failures
      url: https://sre.google/sre-book/addressing-cascading-failures/
    - label: Google SRE Book — Data Integrity
      url: https://sre.google/sre-book/data-integrity/
    - label: Google SRE Book — Engagement Model and readiness reviews
      url: https://sre.google/sre-book/evolving-sre-engagement-model/
    - label: Google SRE Book — Launch Coordination Checklist
      url: https://sre.google/sre-book/launch-checklist/
    - label: Google SRE Book — Best Practices for Production Services
      url: https://sre.google/sre-book/service-best-practices/
    - label: Google SRE Workbook — How SRE Relates to DevOps
      url: https://sre.google/workbook/how-sre-relates/
    - label: Google SRE Workbook — Implementing SLOs
      url: https://sre.google/workbook/implementing-slos/
    - label: Google SRE Workbook — Alerting on SLOs
      url: https://sre.google/workbook/alerting-on-slos/
    - label: Google SRE Workbook — Example Error Budget Policy
      url: https://sre.google/workbook/error-budget-policy/
    - label: Google SRE Workbook — Eliminating Toil
      url: https://sre.google/workbook/eliminating-toil/
    - label: Google SRE Workbook — Canarying Releases
      url: https://sre.google/workbook/canarying-releases/
    - label: Google SRE Workbook — Managing Load
      url: https://sre.google/workbook/managing-load/
    - label: Google SRE Workbook — SRE Team Lifecycles
      url: https://sre.google/workbook/team-lifecycles/
    - label: DORA — Software delivery performance metrics
      url: https://dora.dev/guides/dora-metrics/
    - label: Prometheus — Alerting rules
      url: https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/
    - label: Prometheus — Histograms and summaries
      url: https://prometheus.io/docs/practices/histograms/
    - label: AWS — Availability with dependencies
      url: https://docs.aws.amazon.com/whitepapers/latest/availability-and-beyond-improving-resilience/availability-with-dependencies.html
    - label: AWS — Availability with redundancy
      url: https://docs.aws.amazon.com/whitepapers/latest/availability-and-beyond-improving-resilience/availability-with-redundancy.html
    - label: AWS Well-Architected — Disaster recovery strategies (REL13-BP02)
      url: https://docs.aws.amazon.com/wellarchitected/latest/framework/rel13-bp02.html
    - label: AWS Builders' Library — Timeouts, retries and backoff with jitter
      url: https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/
    - label: AWS Builders' Library — Static stability
      url: https://aws.amazon.com/builders-library/static-stability-using-availability-zones/
  lastVerified: 2026-12-30
  difficulty: intermediate
  tags: [sre, reliability, slo, error-budget, monitoring, on-call]
  related:
    - practices/incident-management
    - infrastructure/opentelemetry
    - foundations/system-design
    - practices/trunk-based-development
---

## Mental model

Site reliability engineering treats running a service as a software
problem: engineers automate the work instead of repeating it. No
service is 100% reliable, so you choose a target your users are happy
with. The gap between that target and 100% is a budget, and you spend
it on shipping changes. While budget is left, ship; once it is gone,
fix reliability first.

## What SRE is

| Principle | In practice |
|---|---|
| Operations is a software problem | Engineers write code to run the system |
| Manage by targets | Targets decide what is next |
| Limit operational work | At most half your time |
| Make failure cheap | Small changes, fast undo |
| Share ownership | Developers stay involved |

DevOps is a broad culture that brings development and operations
together. SRE is a specific job, with practices that put those ideas
to work; Google's shorthand is `class SRE implements interface
DevOps`. The 50% cap is what makes it work: anything over the cap goes
back to the product developers, so they gain from building systems that
need less care.

```text
One SRE's time, averaged over a few quarters
  50% or more   engineering projects
  25% or less   on-call
  25% or less   other operational work
```

> **Gotcha:** Renaming an operations team "SRE" changes nothing by
> itself. Without a target that has consequences and protected project
> time, it is the same team with a new title.

## Choosing a reliability target

| Your service… | Availability | Example |
|---|---|---|
| Needs both A and B | A × B | 99.9% × 99.9% ≈ 99.8% |
| Needs either of two copies | 1 − (1 − A)² | Two at 99% → 99.99% |
| Copes without it | Not reduced | Checkout without recommendations |

The target is a product decision. Ask what users notice, what they can
use instead, and what an outage costs you. One more nine can cost 100
times more than the last one, and people on home Wi-Fi cannot tell
99.999% from 100%. The parts you cannot work without limit what you can
promise, so count them first. Treat the result as a rough estimate.

```ts
// Your service plus nine parts it cannot work
// without, each available 99.99% of the time
const overall = 0.9999 ** 10;
// 0.9990: three nines, not four
```

> **Gotcha:** The formula for two copies assumes they fail separately.
> Copies that share a database, a config change or a power supply go
> down together, and the extra nines never appear.

## Picking what to measure

| Kind of service | Measure | A good event is |
|---|---|---|
| Answers requests | Availability, latency | No 5xx, and fast enough |
| Processes data | Freshness, correctness | Recent, and the right value |
| Stores data | Durability | A record you can read back |

A service level indicator (SLI) is good events divided by all valid
events. A service level objective (SLO) is the target for it. Use five
kinds of SLI or fewer, measured as close to the user as you can. For
latency, set two limits, such as 90% under 450 ms and 99% under 900 ms,
so slow requests cannot hide. A rolling 28 days always holds the same
number of weekends, which keeps periods comparable.

```text
Service  checkout           Owner  payments team
SLI      share of POST /pay answered without a
         5xx in under 800 ms, at the load balancer
SLO      99.9% over a rolling 28 days
Budget   0.1% = 2,000 of 2 million requests
Agreed   product, development, on-call
Review   monthly at first, then quarterly
```

> **Tip:** Start with what you already record. Load balancer logs today
> beat perfect browser metrics in three months, and you can move the
> measurement closer to the user later.

## Spending the error budget

| Situation | Agreed action |
|---|---|
| Target met | Release as normal |
| Budget used up | Only urgent and security fixes ship |
| One incident used over 20% | Postmortem with a top-priority fix |
| One kind of outage used over 20% in a quarter | Top priority in next quarter's plan |
| Budget always left over | Release faster, take more risk |

The error budget is 100% minus the SLO. It settles the argument between
shipping and stability, because both sides follow the same number.
Write the policy down, and have product, development and the people on
call agree to it before you need it. A freeze only holds if leadership
backs it.

```ts
function budgetSpent(
  slo: number,
  requests: number,
  failed: number,
) {
  const allowed = (1 - slo) * requests;
  return failed / allowed;
}
budgetSpent(0.999, 2_000_000, 1_500); // ~0.75
```

> **Gotcha:** Users rely on what you deliver, not on what you promised.
> If you run far above your SLO, other teams build as if you never
> fail. Google takes its Chubby lock service down on purpose in quiet
> quarters to expose them.

## Monitoring: the four golden signals

| Signal | Asks | Watch out for |
|---|---|---|
| Latency | How long do requests take? | Fast errors that improve the numbers |
| Traffic | How much demand is there? | Short bursts hidden by averages |
| Errors | How many requests fail? | A 200 response with wrong content |
| Saturation | How full is the service? | Slowdowns well before 100% |

If you can only measure four things, measure these. Alert on what users
feel, and keep causes such as CPU load for debugging. Send each result
to one of three places: a page if someone must act now, a ticket if it
can wait days, a log if nobody needs to look. Add a few checks from
outside, because they see what the user sees.

```text
# Traffic: requests per second
sum(rate(http_requests_total[5m]))
# Errors: share of requests
sum(rate(http_requests_total{code=~"5.."}[5m]))
  / sum(rate(http_requests_total[5m]))
# Latency: 99th percentile
histogram_quantile(0.99, sum by (le) (rate(
  http_request_duration_seconds_bucket[5m])))
# Saturation: disk full within four hours
predict_linear(
  node_filesystem_avail_bytes[1h], 4 * 3600) < 0
```

> **Gotcha:** An average of 100 ms can hide 1% of requests taking five
> seconds. Use percentiles, and never average them across servers: add
> up the histogram buckets first, then compute the percentile.

## Alerting on the budget

| Part of a Prometheus rule | Job |
|---|---|
| `record` | Stores a query result under a new name |
| `expr` | The condition; `and` joins two time windows |
| `keep_firing_for` | Keeps the alert on through short gaps |
| `labels` | Routing, such as `severity: page` |
| `annotations` | Text for people, such as a runbook link |

Burn rate is how fast you spend the budget. At 1, it runs out exactly
when the window ends; at 14.4, an hour costs about 2% of a month's
budget. Page only when a long and a short window both exceed the limit,
so the alert also stops soon after the problem does. The
[incident management sheet](/practices/incident-management/) lists the
usual windows. First, record the error ratio for each one:

```yaml
groups:
- name: checkout-slo
  rules:
  - record: job:errors_per_request:ratio_rate1h
    expr: |
      sum by (job) (rate(
        http_requests_total{code=~"5.."}[1h]))
      / sum by (job) (rate(
        http_requests_total[1h]))
  # Repeat with 5m for the short window
```

Then alert on both. Here `0.001` is the budget of a 99.9% SLO. Leave
out `for`: a one-hour `for` waits the full hour even in a total outage,
and one good reading restarts it.

```yaml
  - alert: CheckoutBudgetBurn
    expr: |
      job:errors_per_request:ratio_rate1h
        > 14.4 * 0.001
      and
      job:errors_per_request:ratio_rate5m
        > 14.4 * 0.001
    labels:
      severity: page
    annotations:
      summary: 2% of the budget gone in an hour
      runbook_url: https://wiki.example/checkout
```

> **Gotcha:** This alert stays silent when traffic stops. With no
> requests the ratio is 0 ÷ 0, which never exceeds a limit, so if DNS
> breaks, nobody is paged. Add an outside check or an alert on missing
> traffic.

## Cutting toil

| Sign of toil | Ask |
|---|---|
| Manual | Does a person have to run it? |
| Repetitive | Have you done it many times before? |
| Automatable | Could a machine do it just as well? |
| Reactive | Did an interruption start it? |
| No lasting value | Is the service the same afterwards? |
| Grows with the service | Do twice the users mean twice the work? |

Toil is not simply work you dislike. Meetings are overhead, and a dull
one-off cleanup is engineering if the service ends up better. Track
toil in tickets, then rank it by time saved against the cost of the
fix. First ask whether you can refuse the task or do it in batches.
Next, change the system so the need disappears. Failing that, let users
serve themselves, or automate it.

```text
Example task         Runs/month  Min each   Hours
Restart stuck job            60        10      10
Set up a customer            40        15      10
Renew certificates            4        30       2
```

> **Gotcha:** A script you start by hand is still toil. What counts is
> the time a person spends on it, so automate the trigger as well as the
> steps.

## Shipping changes safely

| Practice | Why it helps |
|---|---|
| Small changes | Easier to understand and to undo |
| Rollout in stages | A bad version reaches few users |
| Canary against control | Compares versions at the same time |
| Automatic rollback | Recovers without waiting for a person |
| Staged config changes | Bad config causes outages too |

Google traced roughly 70% of its outages to changes in a live system. A
canary is a small share of servers running the new version while the
rest, the control, keeps the old one. Compare the two on a few signals
users would notice, such as errors and latency. Damage is proportional
to the traffic you expose. To see whether your process is improving,
track the five DORA metrics: change lead time, deployment frequency,
failed deployment recovery time, change fail rate and deployment rework
rate.

```ts
// A release that breaks 20% of its requests
const broken = 0.2;
const everyone = broken * 1; // 20% overall
const canary = broken * 0.05; // 1% overall
```

> **Gotcha:** Comparing today with yesterday is not a canary. Traffic
> changes by hour and by weekday, so run both versions at the same time.
> When the canary looks wrong, roll back first and investigate after.

## Surviving overload

| Defense | What it does |
|---|---|
| Timeout | Stops waiting for a call that will not finish |
| Deadline propagation | Tells each service how much time is left |
| Backoff with jitter | Spreads retries out over time |
| Retry budget | Caps retries, for example at 10% of requests |
| Load shedding | Rejects extra requests early, with a 503 |
| Graceful degradation | Gives a cheaper answer instead of none |

In a cascading failure, one overloaded server fails, its traffic moves
to the others, and they fail too. Servers protect themselves by
rejecting what they cannot finish in time. Clients help by giving up
sooner. To choose a timeout, start from the 99.9th percentile latency of
the service you call. Retry only temporary errors, and only calls that
are safe to repeat. This version tries three times, waiting a
random time of up to 200 ms, then up to 400 ms.

```ts
async function retry<T>(
  call: (signal: AbortSignal) => Promise<T>,
  canRetry: (err: unknown) => boolean,
): Promise<T> {
  for (let tries = 1; ; tries++) {
    const signal = AbortSignal.timeout(1000);
    try {
      return await call(signal);
    } catch (err) {
      if (tries >= 3 || !canRetry(err)) throw err;
    }
    const ms = Math.random() * 100 * 2 ** tries;
    await new Promise((r) => setTimeout(r, ms));
  }
}
```

> **Warning:** Retries multiply across layers. If the browser, the
> frontend and the backend each make four attempts, one click can become
> 64 database queries, just when the database is struggling. Retry in
> one layer only.

## Planning capacity

| Rule | Why |
|---|---|
| Have N + 2 | Covers two outages at once |
| Test until it breaks | Shows what fails first |
| Limit autoscaling | A bug can scale without end |
| Scale before you shed | Shedding hides demand |
| Keep spares running | New servers may not start |

N + 2 means peak traffic still fits with two instances down: one for
planned work, one by surprise. Forecast normal growth, and add launches
and campaigns separately. Measure how much traffic one instance
handles, and measure again regularly, because each release can change
the answer. The last rule is called static stability: the service keeps
working on what is already running, even when nothing new can be
started.

```ts
// each = requests a second one instance handles
function needed(peak: number, each: number) {
  return Math.ceil(peak / each) + 2;
}
needed(19_000, 5_000); // 6
```

> **Gotcha:** A cache added for speed can turn into capacity you depend
> on. If the service cannot handle peak traffic with an empty cache, a
> simple restart becomes an outage. Load test it with the cache empty.

## Protecting data

| Recovery plan | Data lost (RPO) | Time to recover (RTO) |
|---|---|---|
| Backup and restore | Hours | Up to a day |
| Pilot light | Minutes | Tens of minutes |
| Warm standby | Seconds | Minutes |
| Active-active | Near zero | Near zero |

The recovery point objective (RPO) is how much recent data you can
afford to lose; the recovery time objective (RTO) is how long you can be
down. Each row costs more than the one above. A pilot light keeps data
copied to a second region with the servers off, while a warm standby
runs a small working copy there. Protect the data itself in layers: soft
delete for mistakes, backups for losses, and regular checks that catch
damage while a good backup still exists. Until you have restored a
backup, you do not know that it works.

```text
Restore drill
1. Take the latest backup, as in a real loss
2. Restore it to an empty, separate database
3. Check row counts and key business rules
4. Time taken          -> your real RTO
5. Age of newest row   -> your real RPO
```

> **Warning:** Replication is not a backup. A mistaken delete or a
> corrupt row is copied to every replica, usually before anyone notices.

## Troubleshooting under pressure

| Step | Do this |
|---|---|
| Triage | Judge the impact, then get users working |
| Examine | Read metrics, logs and traces from the start time |
| Diagnose | Ask what changed; split the system in half |
| Test | Check the likeliest cause first; note results |
| Cure | Fix it, then write the postmortem |

Your first instinct will be to look for the cause. Resist it, and stop
the harm first: roll back, move traffic away, or switch a feature off.
Save logs before you restart anything. Working systems tend to keep
working until something touches them, so recent releases, config changes
and traffic shifts are the best place to start.

```text
14:02  Page: checkout errors at 4%, target 0.1%
14:04  Triage: all regions, began 13:58
14:05  Changed: release 412 went out at 13:57
14:06  Mitigate: save logs, roll back 412
14:11  Errors at 0.02%; now look for the cause
```

> **Gotcha:** Two graphs that move together may share a cause, or match
> by chance. Before you act on a theory, find a check that would prove it
> wrong, and run that check.

## Staying healthy on call

| Limit | Google's number |
|---|---|
| Time spent on call | 25% at most |
| Incidents per 12-hour shift | 2 at most |
| Time to respond | 5 min if user-facing, else 30 min |
| People, one site | 8 or more |
| People, two sites | 6 or more at each |

The team sizes assume week-long shifts with a primary and a secondary
person. More than two incidents a shift leaves no time to learn from
them, so treat that as a fault to fix. Give every page a runbook: Google
saw repairs go about three times faster with one. For severity levels,
roles and postmortems, see
[incident management](/practices/incident-management/).

```text
Runbook: CheckoutBudgetBurn
Means     customers cannot pay right now
Look at   checkout dashboard, last 3 releases
Try 1     roll back the latest release
Try 2     switch to the backup card provider
Escalate  payments lead, after 15 minutes
```

> **Gotcha:** Too few pages is a problem as well. Skills fade, and a
> short outage becomes a long one. Act out a past incident regularly, so
> the first real one is not the first practice.

## Reviewing production readiness

| Area | Ask before launch |
|---|---|
| Failure | What if a server, a zone or a dependency dies? |
| Capacity | Is it load tested for the launch spike? |
| Monitoring | Who gets paged, and for what? |
| Release | Is it staged, and is rollback tested? |
| Data | Have you restored a backup? |
| Security | Has the design been reviewed? |

At Google, a service must pass a production readiness review (PRR)
before an SRE team agrees to run it. The same review is useful when you
run the service yourself. Hold it while the design can still change,
because the fixes are cheaper then.

```text
Readiness review: checkout
[x] Survives losing a zone (tested)
[x] Load tested at twice the launch forecast
[x] Runbook for every page
[ ] Rollback tested       -> blocks launch
[ ] Restore drill         -> before launch
```

## Starting without an SRE team

| Step | First version |
|---|---|
| Pick a target | One SLO for the most important user action |
| Agree on a policy | One page, backed by leadership |
| Measure | Logs you already have |
| Alert | Budget alerts replace noisy ones |
| Learn | A postmortem for each large budget loss |
| Free up time | Remove the biggest source of toil |

You can practice SRE without hiring one. What you cannot skip is an SLO
with consequences, because without it the target is 100% by default and
you only ever react. Build from the bottom up: monitoring, incident
response, postmortems, testing and releases, then capacity. When you do
hire, place the first SRE in a product team, in operations, or across
several teams, wherever the most urgent problem is.

```text
Example plan
Week 1    Write one SLO, measure it from logs
Week 2    Agree on the error budget policy
Week 4    Replace noisy alerts with budget alerts
Month 2   First postmortem and first runbooks
Month 3   First restore drill, first load test
```

## Further reading

- [Google SRE Book](https://sre.google/sre-book/table-of-contents/)
- [Google SRE Workbook](https://sre.google/workbook/table-of-contents/)
- [Example error budget policy](https://sre.google/workbook/error-budget-policy/)
- [DORA software delivery metrics](https://dora.dev/guides/dora-metrics/)
- [Prometheus alerting practices](https://prometheus.io/docs/practices/alerting/)
- [AWS disaster recovery strategies](https://docs.aws.amazon.com/wellarchitected/latest/framework/rel13-bp02.html)
