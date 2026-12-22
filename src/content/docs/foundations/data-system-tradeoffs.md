---
title: "No Silver Database: Data System Tradeoffs"
description: OLTP vs OLAP, warehouses and lakes, source of truth, cloud vs self-hosting, distributed systems, microservices, serverless and privacy law — in plain words, with every abbreviation explained.
cheatsheet:
  slug: data-system-tradeoffs
  section: foundations
  summary: OLTP vs OLAP, warehouses and lakes, cloud vs self-hosted, one machine vs many, privacy law — in plain words, with every abbreviation decoded.
  topicVersion: "N/A"
  verifiedAgainst:
    - label: Designing Data-Intensive Applications, 2nd ed., Chapter 1 (Kleppmann and Riccomini, O'Reilly)
      url: https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/ch01.html
    - label: Regulation (EU) 2016/679 (GDPR) — Articles 5 and 17
      url: https://eur-lex.europa.eu/eli/reg/2016/679/oj
    - label: AWS Lambda — Execution environment lifecycle
      url: https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtime-environment.html
    - label: Amazon EC2 — Data persistence for instance store volumes
      url: https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-store-lifetime.html
    - label: DuckDB — S3 API support
      url: https://duckdb.org/docs/current/core_extensions/httpfs/s3api
    - label: AWS — System and Organization Controls (SOC) FAQs
      url: https://aws.amazon.com/compliance/soc-faqs/
  lastVerified: 2026-12-22
  difficulty: intermediate
  tags: [architecture, databases, oltp, olap, cloud, distributed-systems, privacy]
  related:
    - foundations/system-design
    - foundations/microservices
    - foundations/data-analytics
    - data/postgresql
---

## Mental model

No data system is best at everything: each one gives something up to be
good at its job. Four choices shape most architectures — who the data
serves (users or analysts), who runs the system (you or a vendor), how
many machines it spans, and what the law lets you keep. When someone
calls a tool "better", ask: better at what, and at what cost?

## Building blocks and the source of truth

| Block | Job | Holds |
|---|---|---|
| Database | Store now, find later | Original |
| Cache | Skip repeating slow work | Copy |
| Search index | Find by keyword or filter | Copy |
| Stream job | React to each event | Copy |
| Batch job | Crunch data on a schedule | Copy |

An app is **data-intensive** when the hard part is the data — its size,
its changes, keeping it correct through crashes — rather than heavy
computation. Backend code is usually **stateless**: it forgets a request
once it has answered, so anything worth keeping lives in one of these
blocks.

For each piece of data, know which copy is the **source of truth** (also
called the _system of record_): the place it is written first. All other
copies are **derived data** — caches, indexes, summary tables, trained
models. You can delete derived data and rebuild it. If two copies
disagree, the source of truth is right by definition.

```sql
-- Derived from orders, the source of truth
CREATE TABLE customer_totals AS
SELECT customer_id, SUM(total) AS spent
FROM orders
GROUP BY customer_id;  -- customer 2: 200

INSERT INTO orders VALUES (4, 2, 60);
-- orders: 260, customer_totals: 200 (stale)
```

> **Gotcha:** No product is a source of truth by nature; your code
> decides. If one code path writes only to Redis, that "cache" is now
> the only home of that data, and an eviction deletes it for good.

## Two workloads: OLTP and OLAP

| Trait | OLTP | OLAP |
|---|---|---|
| Purpose | Run the app | Study the app |
| Reads | A few rows, by key | Huge scans |
| Writes | Single records | Bulk loads, streams |
| Queries | Fixed, in your code | Ad hoc, by analysts |
| Shows | The state right now | History over time |
| Usual size | Gigabytes and up | Terabytes and up |

**OLTP** (online transaction processing) is everyday app traffic: load a
cart, save an order, check a permission. "Transaction" is left over from
the days when each write recorded a sale; here it means any small, quick
read or write, not `BEGIN … COMMIT`.
**OLAP** (online analytical processing) answers business questions, such
as "which products sell together?". It feeds **BI** (business
intelligence) dashboards and data science.

```sql
-- OLTP: a "point query", one row by key
SELECT total FROM orders WHERE id = 3;

-- OLAP: read every row, return a summary
SELECT c.name, SUM(o.total) AS revenue
FROM orders o
JOIN customers c ON c.id = o.customer_id
GROUP BY c.name;  -- Alice 190, Bob 260
```

> **Tip:** Live stats inside your product ("views of your post today")
> are analytical queries with an app's deadline. Databases built for
> this _product analytics_ niche include ClickHouse, Apache Druid and
> Apache Pinot.

## Warehouses, lakes and pipelines

| Term | What it is |
|---|---|
| Data warehouse | A separate SQL database for analysts, with read-only copies from every system |
| Data lake | Cheap storage for raw files of any kind: tables, logs, images |
| ETL | Extract, transform, load: reshape data, then store it |
| ELT | Extract, load, transform: store it first, reshape it there |
| Reverse ETL | Send analysis results back into the app |
| HTAP | Hybrid transactional/analytical processing: one database for both workloads |

Why not let analysts query production? The data is scattered over many
systems (**data silos**), the tables are laid out for lookups rather than
scans, one heavy report slows down every user, and production is often
off-limits for security reasons. So a pipeline copies the data out.

A warehouse expects neat tables. A lake accepts any file, which suits
machine learning (**ML**) work done in Python rather than SQL. Storing
data raw, so each team can shape it as needed, is jokingly called the
_sushi principle_. Pipelines run as nightly batches, or as streams when
seconds matter, as in blocking fraud. **Data engineers** build them, and
**analytics engineers** shape the results for analysts and data
scientists.

```text
shop DB  --+
stock DB --+--> lake ---> warehouse --> reports
CRM API  --+    (raw)     (tables)
                  |
                  +-----> ML training
                               |
app <----- reverse ETL --------+
```

> **Gotcha:** HTAP does not replace the warehouse. Each service usually
> has its own database, and the warehouse exists to join them all. HTAP
> fits when _one_ app needs both workloads, as in fraud checks.

## Cloud or self-hosted

| Question | Leans cloud | Leans self-hosted |
|---|---|---|
| Can your team run it? | No | Yes, already does |
| What is the load like? | Spiky | Steady |
| Does it set you apart? | No, it is routine | Yes, it is your edge |
| Need deep tuning? | No | Yes, or special hardware |
| Must you see inside? | No | Yes: logs, metrics, source |

This is a scale, not a switch. At one end you write and run the software
yourself. In the middle you run someone else's software, such as MySQL,
on your own hardware (**on-premises**) or on rented virtual machines
(**IaaS**, infrastructure as a service). At the far end is **SaaS**
(software as a service): the vendor runs it, and you only see a web page
or an API. Each step means less work and less control.

```text
Need: 20 servers for 1 h a day, 2 otherwise

Own:   20 x 24         = 480 server-hours
Rent:  20 x 1 + 2 x 23 =  66 server-hours

480 / 66 = 7.3
Renting wins unless a rented hour costs over
7.3x an owned one. With steady load, that
advantage is gone.
```

> **Warning:** With **vendor lock-in**, a price rise, a shutdown or
> political sanctions force you to migrate on someone else's schedule.
> Prefer services whose API others also offer (PostgreSQL, S3), and test
> your data export before you need it.

### What stays your job

| Running servers | Using cloud services |
|---|---|
| Plan disk space ahead | Plan the bill: you pay per use |
| Tune for speed | Tune for cost |
| Add machines in time | Know the quotas (service limits) |
| Patch the operating system | Patch your app and its libraries |

The cloud changes operations work; it does not remove it. You still
connect the services, secure the app and find the cause of outages.
**DevOps** (development + operations) gives that work to the team that
writes the code. **SRE** (site reliability engineering) is Google's
version of the idea. Both prefer automation to manual fixes, disposable
servers to hand-kept ones, and frequent small releases.

## Cloud native: storage apart from compute

| Storage | Acts like | Catch |
|---|---|---|
| Local disk | A normal disk | Lost with the machine |
| Virtual disk (Amazon EBS) | A disk you can move between machines | Every read and write crosses the network |
| Object store (Amazon S3) | A huge folder of whole files | Poor fit for tiny values |

**Cloud native** means designed around cloud services, not an old program
moved to a rented server. The key idea is to **separate storage from
compute**: files sit in an object store that keeps copies on many
machines, while servers that hold nothing precious come and go with the
load. Snowflake, a cloud data warehouse, keeps its data in S3 this way.
Amazon Aurora makes the same split for OLTP, with a storage service of
its own.

Such services are usually **multitenant**: many customers share the same
hardware. That makes them cheap to run, but the provider must stop one
customer from slowing down, or seeing, another.

```bash
# Storage: S3. Compute: your laptop.
# Example bucket; needs read access to it.
duckdb -c "
  SELECT country, count(*) AS n
  FROM 's3://shop-lake/events/*.parquet'
  GROUP BY country"
```

> **Gotcha:** An EC2 instance's local disk (_instance store_) survives a
> reboot, but not a stop, hibernation or termination. Use it as a cache,
> never as the only copy.

## One machine or many

| Reason to spread out | Example |
|---|---|
| Survive failures | Another server takes over |
| Outgrow one machine | Too much data or traffic |
| Be close to users | Servers in Europe and Asia |
| Follow demand | More servers by day, fewer at night |
| Match the hardware | GPUs for ML, many disks for storage |
| Obey the law | Some data must stay in its country |

A **distributed system** is a group of machines (**nodes**) working
together over a network. The price: a network call is vastly slower than
a function call, and it can fail without telling you what happened. When
something is slow, you need **observability** tools such as OpenTelemetry
to see which service caused it.

So stay on one machine while you can. Servers have grown huge, SQLite and
DuckDB handle many workloads on a single node, and some single-threaded
programs have outrun clusters of 100+ CPU cores.

```ts
async function pay(orderId: string) {
  return fetch("https://pay.example/charges", {
    method: "POST",
    // Same key on each retry, so a server
    // that supports it charges only once.
    headers: { "Idempotency-Key": orderId },
    body: JSON.stringify({ orderId }),
    signal: AbortSignal.timeout(3000),
  });
}
```

> **Gotcha:** A timeout does not mean "failed", it means "unknown". The
> request may have worked and only the reply got lost. Make the call
> **idempotent** (safe to repeat) before you retry it.

### Cloud or supercomputer

| Topic | Cloud | Supercomputer |
|---|---|---|
| Built for | Services that are always on | Giant calculations, such as weather |
| A node dies | Carry on without it | Stop, repair, resume from a checkpoint |
| Users | Strangers, kept apart | Trusted, sharing memory |
| Location | Many regions | Close together |

Supercomputing is also called **HPC** (high-performance computing). You
will rarely build for it, but large analytics jobs borrow its tricks.

## Microservices and serverless

| Style | You gain | You pay |
|---|---|---|
| One application | Easy to test, deploy and debug | Teams wait for each other |
| Microservices | Teams release on their own | Network failures, more to deploy and monitor |
| Serverless | No idle cost, scales itself | Slow first start, time limits |

**Microservices** are a refinement of **SOA** (service-oriented
architecture): each service has one purpose, one owning team and its own
database. They mainly solve a people problem, letting many teams work
without waiting for each other. With one or two teams, they are mostly
overhead.

Do not share a database between services. Its tables become a public API
that nobody dares to change, and one service's slow query hurts the rest.
The cost: keeping data consistent across services is now your code's job.
So is changing an API without breaking its callers; a contract written in
OpenAPI or gRPC helps you catch a removed field early.

**Serverless**, or **FaaS** (function as a service), still uses servers;
you just never see them. The provider starts your function when a request
arrives and bills only for the time it runs.

```js
// Runs once per new instance ("cold start")
let hits = 0;

// Runs on every request
export async function handler() {
  hits += 1;
  return {
    statusCode: 200,
    body: `hit ${hits} on this instance`,
  };
}
```

> **Gotcha:** `hits` counts correctly on your laptop and wrongly in
> production, where each instance has its own copy and loses it when
> recycled. Reuse connections this way, but keep shared state in a
> database.

## Privacy and the law

| Rule | What it means for your design |
|---|---|
| Purpose limitation | State it; no unrelated reuse |
| Data minimization | Do not collect "just in case" |
| Storage limitation | Set an expiry date on data |
| Right to erasure | Know and delete every copy |
| Data residency | Keep data in its country |
| PCI DSS, SOC 2 | Expect outside auditors |

The **GDPR** (General Data Protection Regulation) has protected people in
the EU since 2018 and is the source of the first four rules. The **CCPA**
(California Consumer Privacy Act) also grants a right to delete. The GDPR
names no approved technologies on purpose, so turning its principles into
a design is up to you. Law is also only the minimum: software that
decides who gets a loan or an interview changes lives, regulated or not.

Erasure is the hard one: logs that only ever grow and trained models were
never built to forget. Storage also costs more than its bill. Data can
leak, bring fines, or be demanded by authorities, and a location history
can put a user in danger. Data you never stored can do none of that.

```text
Erase user 42: every copy, not one row

orders DB     delete or anonymize
cache         evict user:42
search index  delete the document
lake files    rewrite without the user
event log     cannot be edited: plan ahead
ML model      retrain, or justify keeping it
backups       expire on a fixed schedule
```

> **Gotcha:** Deleting everything on request can break the law too. The
> right to erasure has exceptions, such as records another law makes you
> keep. Get legal advice on which data that covers, then delete the rest.

## Abbreviation decoder

### Data and analytics

| Short | Stands for | In plain words |
|---|---|---|
| OLTP | Online transaction processing | Small, quick app queries |
| OLAP | Online analytical processing | Big questions over history |
| HTAP | Hybrid transactional and analytical processing | One database for both |
| ETL, ELT | Extract, transform, load | Copying data to analysts |
| BI | Business intelligence | Reports that guide decisions |
| CRM | Customer relationship management | Software that tracks customers |

### Cloud

| Short | Stands for | In plain words |
|---|---|---|
| SaaS | Software as a service | Rent a finished app |
| IaaS | Infrastructure as a service | Rent machines |
| FaaS | Function as a service | Rent run time for a function |
| VM | Virtual machine | A computer simulated in software |
| S3 | Simple Storage Service | Amazon's object store |
| EBS | Elastic Block Store | Amazon's virtual disks |

### Teams and services

| Short | Stands for | In plain words |
|---|---|---|
| DBA | Database administrator | Keeps databases healthy |
| DevOps | Development + operations | Who builds it also runs it |
| SRE | Site reliability engineering | Software engineers running production |
| SOA | Service-oriented architecture | Older cousin of microservices |
| API | Application programming interface | How programs talk to each other |
| RPC | Remote procedure call | Calling a function elsewhere; gRPC is one kind |

### Machine learning and hardware

| Short | Stands for | In plain words |
|---|---|---|
| ML | Machine learning | Software that learns from examples |
| NLP | Natural language processing | Getting meaning from human text |
| GPU | Graphics processing unit | Chip for many sums at once |
| HPC | High-performance computing | Supercomputers |
| RAID | Redundant array of independent disks | Copies across disks in one machine |
| RDMA | Remote direct memory access | Reading another machine's memory directly |

### Law and audits

| Short | Stands for | In plain words |
|---|---|---|
| GDPR | General Data Protection Regulation | EU privacy law |
| CCPA | California Consumer Privacy Act | California privacy law |
| PCI DSS | Payment Card Industry Data Security Standard | Rules for handling card data |
| SOC 2 | System and Organization Controls | Audit of a vendor's security |

> **Tip:** "-aaS" always means "as a service": someone else runs it. The
> letter in front says what you rent: machines (I), functions (F) or the
> whole app (S).

## Further reading

- [Designing Data-Intensive Applications, 2nd edition — Chapter 1](https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/ch01.html), the chapter this sheet follows
- [GDPR full text](https://eur-lex.europa.eu/eli/reg/2016/679/oj) — Article 5 (principles) and Article 17 (erasure)
- [System Design](/foundations/system-design/) for caching, replication and sharding
- [Microservices architecture](/foundations/microservices/) for service boundaries and sagas
- [Data Analytics](/foundations/data-analytics/) for writing the OLAP queries
