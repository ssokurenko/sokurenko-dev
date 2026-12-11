---
title: Frontend System Design
description: Designing a frontend app end to end — requirements, rendering strategy, component architecture, state and data model, API and real-time choices, performance at scale, resilience, security and accessibility, plus the RADIO interview walkthrough.
cheatsheet:
  slug: frontend-system-design
  section: frontend
  summary: Design a frontend from requirements to optimizations — rendering, components, state, APIs, real-time, scale, resilience and security, plus RADIO.
  topicVersion: "N/A"
  verifiedAgainst:
    - label: web.dev — Rendering on the Web
      url: https://web.dev/articles/rendering-on-the-web
    - label: MDN — Using server-sent events
      url: https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events
    - label: MDN — The WebSocket API
      url: https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API
    - label: MDN — AbortController
      url: https://developer.mozilla.org/en-US/docs/Web/API/AbortController
    - label: MDN — Content Security Policy
      url: https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP
    - label: OWASP — HTML5 Security Cheat Sheet
      url: https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html
  lastVerified: 2026-12-11
  difficulty: advanced
  tags: [architecture, rendering, state, interviews, scalability]
  related:
    - foundations/system-design
    - frontend/web-performance
    - frontend/react-state-management
    - frontend/accessibility
    - backend/realtime
---

## Mental model

A frontend design is a set of decisions about **where work happens**:
on the server or the client, at build time or per request, in the
network or on the main thread. Every choice moves cost between the
user's device, the network and your servers. Pin down the users,
devices and data first, then each decision has a reason instead of a
preference.

## Requirements first

| Kind | Ask about |
|---|---|
| Functional | Core flows, who uses them, what is out of scope |
| Users and devices | Low-end phones, slow networks, desktop only? |
| Content | Public and indexable, or behind a login? |
| Data | Size, update rate, who else writes it |
| Quality | Accessibility, languages, offline, latency |

Requirements decide the architecture. "Public, indexed, mostly read"
points to server or static rendering; "behind a login, highly
interactive" points to client rendering. Write the answers down and
name what you will not build, so later trade-offs have something to
point back to.

```text
News feed, scoped:
  in   view feed, infinite scroll, like, post text
  out  comments, DMs, notifications
  users  mobile-first, 3G-class networks
  data   ~20 posts per page, new posts arrive
  must   keyboard + screen reader, 2 languages
```

> **Gotcha:** Skipping non-functional requirements is the most common
> miss. "Must work on a low-end Android phone" changes bundle size,
> rendering mode and list strategy more than any feature does.

## Rendering strategy

| Strategy | HTML built | Fits |
|---|---|---|
| CSR | In the browser | Apps behind a login |
| SSR | On the server, per request | Personalized, indexed pages |
| Static (SSG) | At build time | Docs, marketing, blogs |
| Streaming SSR | Per request, in chunks | Fast shell, slow data |
| Islands | Static page, hydrated parts | Content with a little UI |

Server and static rendering send ready HTML, so content paints before
JavaScript arrives. Client rendering ships an empty shell and builds
the page after the bundle downloads and runs. Mix them per route: a
static landing page, a server-rendered product page and a client
dashboard can live in one app.

```text
route         rendering     why
/             static        same for everyone
/p/:id        SSR + cache   indexed, changes daily
/app/*        CSR           private, interactive
```

> **Gotcha:** A server-rendered page looks ready before it is.
> Until hydration finishes, buttons render but do nothing, so a large
> bundle turns fast first paint into slow, dead first taps.

## Component architecture

| Layer | Owns | Example |
|---|---|---|
| Route | Data loading, URL state | `FeedPage` |
| Container | Wiring state to UI | `FeedList` |
| Presentational | Props in, events out | `PostCard` |
| Design system | Tokens and primitives | `Button` |

Draw the component tree before the data flow. Keep presentational
components free of fetching and stores, so they are easy to test and
reuse. Put an error boundary around each region that can fail on its
own, so one broken widget does not blank the whole page.

```text
FeedPage           route: loads data, owns ?tab=
  Composer         local form state
  ErrorBoundary    isolates the feed
    FeedList       reads feed cache, virtualizes
      PostCard     props only
```

## State and data model

| State | Lives in | Example |
|---|---|---|
| Server cache | Query cache | Feed pages, profile |
| URL | Router | Tab, filter, search |
| Form | Component or form library | Draft post |
| UI | Component | Menu open |
| Global client | Small store | Theme, signed-in user |

Most "global state" is really a cache of server data, and a query
cache handles freshness, deduplication and refetching for it. For
data shared across views, **normalize**: store each entity once by ID
and keep lists as ID arrays, so a like updates every view at once.

```ts
type User = { id: string; name: string };
type Post = { id: string; text: string };
type Feed = {
  users: Record<string, User>;
  posts: Record<string, Post & { by: string }>;
  order: string[]; // post IDs, newest first
};

const feed: Feed = {
  users: { u1: { id: "u1", name: "Ada" } },
  posts: { p1: { id: "p1", text: "Hi", by: "u1" } },
  order: ["p1"],
};
```

> **Gotcha:** Copying server data into a client store creates two
> sources of truth. They drift after the first refetch or mutation;
> keep server data in the cache and derive from it.

## API interface and real-time

| Need | Choose |
|---|---|
| Infinite feed | Cursor pagination |
| Jump to page N | Offset pagination |
| Rare updates | Polling |
| Server-to-client push | Server-sent events |
| Two-way, low latency | WebSocket |

Cursor pagination asks for "items after X", so new rows arriving at
the top do not shift pages and cause duplicates. Server-sent events
are one-way over plain HTTP and reconnect on their own; WebSockets are
two-way but you handle reconnects yourself. Cancel requests the user
no longer needs, such as a search the next keystroke replaced.

```ts
type Page = { items: string[]; next?: string };

async function load(
  after: string,
  signal: AbortSignal,
): Promise<Page> {
  const q = new URLSearchParams({ after });
  const res = await fetch(`/feed?${q}`, { signal });
  if (!res.ok) throw new Error(`${res.status}`);
  return (await res.json()) as Page;
}

const ctrl = new AbortController();
load("p42", ctrl.signal).catch(() => {});
ctrl.abort(); // fetch rejects with "AbortError"
```

> **Gotcha:** Over HTTP/1.1, a browser allows only six SSE
> connections per domain, counted across all tabs. The seventh tab
> waits; serve event streams over HTTP/2 or share one per browser.

## Performance at scale

| Problem | Technique |
|---|---|
| 10,000-row list | Virtualize: render visible rows only |
| Big first bundle | Split code by route and by feature |
| Heavy images | `srcset`, modern formats, lazy below fold |
| Fetch per keystroke | Debounce input, cancel stale requests |
| Scroll listeners | `IntersectionObserver` |

Set a budget from the requirements: target device, network and
JavaScript size. A list of 10,000 DOM nodes is slow to render, lay
out and update no matter how fast the data arrived; virtualization
keeps the DOM to a screenful plus a small overscan.

```ts
const ROW = 40;     // px, fixed row height
const VIEW = 800;   // px, viewport height
const OVERSCAN = 5; // extra rows on each side

function visible(top: number, total: number) {
  const first = Math.floor(top / ROW);
  const last = first + Math.ceil(VIEW / ROW);
  const start = Math.max(0, first - OVERSCAN);
  const end = Math.min(total, last + OVERSCAN);
  return { start, end, offsetY: start * ROW };
}

visible(4000, 10_000);
// { start: 95, end: 125, offsetY: 3800 }
```

> **Tip:** Virtualized rows are not in the DOM, so browser find
> (Ctrl+F) and screen readers cannot reach them. Paginate or offer a
> "load more" when users need to search the whole list.

## Resilience

| Concern | Pattern |
|---|---|
| Slow writes | Optimistic update with rollback |
| Flaky network | Retry with backoff, idempotent writes |
| Offline | Service worker cache, queue writes |
| A widget crashes | Error boundary per region |
| Double submit | Disable while pending, idempotency key |

Optimistic updates show the result before the server confirms, then
undo it if the request fails. Every loading state needs an error
state and a retry. Design for the network being slow, not just
absent: a 10-second request is worse than a clear failure.

```ts
type Todo = { id: string; done: boolean };
let todos: Todo[] = [{ id: "1", done: false }];
function flip(id: string) {
  todos = todos.map((t) =>
    t.id === id ? { ...t, done: !t.done } : t,
  );
}

async function toggle(id: string) {
  flip(id); // show the change now
  const res = await fetch(`/api/todos/${id}`, {
    method: "PATCH",
  }).catch(() => null);
  if (!res?.ok) flip(id); // undo only this change
}
```

> **Gotcha:** Do not roll back by restoring a snapshot of the whole
> state. With two edits in flight, restoring the first one's snapshot
> also erases the second. Undo only the change that failed, as above.

## Security and accessibility

| Concern | Default |
|---|---|
| XSS | Framework escaping, strict CSP, no raw HTML |
| Session tokens | `HttpOnly` cookie, not `localStorage` |
| CSRF | `SameSite` cookies plus a token |
| Keyboard | Every action reachable and visible focus |
| Screen readers | Semantic HTML, live region for new items |
| Languages | `Intl` formatting, room for longer text |

Treat every piece of user content as hostile when you render it. A
strict Content Security Policy is the backstop when escaping fails: it
blocks scripts the server did not authorize. Accessibility and
internationalization are requirements, not polish; retrofitting them
means touching every component.

```text
Content-Security-Policy:
  script-src 'nonce-{random}' 'strict-dynamic';
  object-src 'none';
  base-uri 'none'
```

> **Warning:** Any script that runs on your origin can read
> `localStorage`. One XSS bug there leaks every stored token; an
> `HttpOnly` cookie is not readable from JavaScript at all.

## The interview walkthrough

| Step | Time | Produce |
|---|---|---|
| **R**equirements | 5–8 min | Scope, users, constraints |
| **A**rchitecture | 10 min | Component tree, data flow |
| **D**ata model | 5–8 min | Entities, where each lives |
| **I**nterface | 5–8 min | APIs and component props |
| **O**ptimizations | 10–15 min | Performance, a11y, resilience |

RADIO is a common format for a 45-minute frontend design interview.
Spend real time on requirements and state your assumptions aloud;
the interviewer grades the trade-offs you name, not the number of
boxes. Go deep on one or two optimizations rather than listing ten.

```text
"Design a news feed"
R  mobile, 3G, infinite scroll, a11y
A  SSR shell + client feed, boundary per post
D  normalized posts/users, cursor per feed
I  GET /feed?after=, SSE for new posts
O  virtualize, optimistic like, image srcset
```

## Further reading

- [Foundations — System Design](/foundations/system-design/) for the backend half
- [web.dev — Rendering on the Web](https://web.dev/articles/rendering-on-the-web)
- [MDN — Using server-sent events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)
- [MDN — The WebSocket API](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
- [MDN — Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CSP)
- [OWASP — HTML5 Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html)
