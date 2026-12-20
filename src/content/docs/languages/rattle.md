---
title: Rattle
description: Anthropic's verified Rust dialect — contracts, proof obligations, linear types and what changes coming from Rust.
cheatsheet:
  slug: rattle
  section: languages
  summary: Anthropic's Rust-like, proof-carrying language — contracts, goals, linear types, and how it differs from Rust.
  topicVersion: "research preview (Dec 2026)"
  verifiedAgainst:
    - label: Rattle README (anthropics/rattle)
      url: https://github.com/anthropics/rattle
    - label: A guide to Rattle
      url: https://github.com/anthropics/rattle/blob/main/rattle/docs/GUIDE.md
    - label: Rattle reference
      url: https://github.com/anthropics/rattle/blob/main/rattle/docs/REFERENCE.md
    - label: Rattle threat model
      url: https://github.com/anthropics/rattle/blob/main/rattle/docs/THREAT_MODEL.md
    - label: The Rust dialect
      url: https://github.com/anthropics/rattle/blob/main/rattle/tests/dialect/README.md
    - label: The Rust Reference
      url: https://doc.rust-lang.org/reference/
  lastVerified: 2026-12-19
  difficulty: advanced
  tags: [rattle, rust, formal-verification, contracts, proofs, antt]
  related: [languages/rust]
  pdf: true
  video:
    youtube: XXf9VrOUasM
    title: "Rattle: Rust Where Every Runtime Check Becomes a Proof"
---

## Mental model

Rattle is Rust with the runtime checks replaced by proofs. Wherever Rust would insert a check, trust `unsafe`, or simply hope, Rattle creates a _goal_ that must be proved before the build succeeds. Contracts and proofs are written in AnTT, a separate proof assistant, and they are checked against the compiler's MIR, then carried by a verified backend all the way to x86 bytes. A build either verifies or fails; "it compiled" means "it was proved".

## Rattle vs Rust at a glance

| Concern | Rust | Rattle |
|---|---|---|
| Integer overflow | Panics in debug, wraps in release | A goal: prove it can't happen |
| `unsafe` | Trusted by the compiler | Proved in separation logic |
| Dropping a value | Any type can be dropped | Linear unless it is `Drop` |
| Panic | Unwinds by default | Aborts with `SIGILL` |
| Generics | Always monomorphized | Compiled once; mono is optional |
| Targets | Dozens | x86-64 Linux only |

Syntax, ownership, borrowing, traits, closures and `async` follow Rust; the borrow checker follows Polonius. The differences are all where Rust relies on a run-time check or on the programmer's word. Rattle also aims for 10× faster debug builds than Rust and under 100 ms from edit to binary in incremental mode, with a self-hosted, verified O3 backend.

```rust
fn normalize(word: &str) -> String {
    word.chars()
        .filter(|c| c.is_alphabetic())
        .collect::<String>()
        .to_lowercase()
}
// Proved memory-safe with no contract
// (Rust dialect, see below)
```

> **Warning:** Rattle is a research preview: not security audited, not maintained, and not for production or for checking untrusted code.

## Crates and builds

| Path or command | Purpose |
|---|---|
| `src/*.rt` | Code and contracts (`.rs` = Rust dialect) |
| `specs/`, `proofs/` | AnTT definitions and proofs |
| `bazel build //pkg:name` | Build and verify the crate |
| `bazel run //pkg:name.dev` | Recheck only what changed |
| `rattle build --unproved` | Skip all proofs |

Cargo is not used: crates are Bazel `rattle_library` or `rattle_binary` rules, and there is no package registry. A passing build prints nothing about proofs except any axioms used. `o3 = True` in a binary's rule gives a release build.

```python
load("@rattle//bazel:rules.bzl", "rattle_binary")

rattle_binary(
    name = "program",
    deps = ["@rattle//library/std"],
)
```

> **Gotcha:** `--unproved` and `proved = False` give no guarantees at all — even safe code can corrupt memory. Only a proved build is memory-safe.

## Starting from Rust: the dialect

| In `#![dialect(Rust)]` or a `.rs` file | In plain Rattle |
|---|---|
| Overflow and bad index panic | Each is a proof goal |
| Every declared type can be dropped | Linear unless `Drop` |
| Floats may be NaN | NaN result is a goal |
| `Ord`, `HashMap` have no laws | Lawful traits, proved |
| No contracts allowed | `requires`, `ensures`, … |

The dialect is sugar over plain Rattle, so ordinary Rust gets a memory-safety proof, often with no manual proof work. It still may panic, loop forever or print the wrong answer — safety is all it proves. The two dialects call each other, so you add contracts by moving one function into a small `.rt` file.

```rust
#![dialect(Rust)]

fn dollars(cents: u64) -> String {
    format!(
        "{}.{:02}",
        cents / 100,
        cents % 100,
    )
}
```

> **Gotcha:** Method lookup can pick a different method than rustc would (library extras win over your trait's), and the proof covers the method that _runs_. Call `Trait::name(&value)` when it matters.

## Contracts

| Clause | Meaning |
|---|---|
| _(none)_ | No UB, no IO of its own; may panic or hang |
| `requires { P }` | Every caller proves `P`; never checked at run time |
| `ensures { Q }` | `Q` holds if the function returns |
| `#[never_panics]` | Does not panic |
| `#[total]` | No panic, terminates, does no IO |
| `#[unconfined]` | May exit and do any IO |

Clause bodies are AnTT propositions that never run. They see mathematical values: a `u8` is a natural number, a `Vec` is a list. `result` is the return value; `x.now` is what a `&` points to; for a `&mut`, `x.old` is the value at the call and `x.new` when the borrow ends. `≡` is equality, `×` and, `⊎` or, `→` implies.

```rust
#[total]
pub fn at(&self, index: usize) -> &T
    requires { index < length self.now }
    ensures {
        specs.IsAt self.now index result.now
    }
{
    unsafe { &*self.buffer.as_ptr().add(index) }
}

pub fn push(&mut self, value: T)
    ensures { self.new ≡ self.old ++ [ value ] }
```

`at` has no bounds check, yet it is safe: each caller proves the index is in range. In Rust the same body is an `unsafe` promise nobody checks.

> **Gotcha:** A `main` that calls `println!` must be `#[unconfined]`, so it can't also be `#[total]` or have an `ensures`. Keep the logic you want to prove in total functions below it.

## Operators need proofs

| You write | You prove |
|---|---|
| `a + b`, `a - b`, `a * b` | No overflow |
| `a / b`, `a % b` | `b ≠ 0`, quotient fits |
| `a[i]`, `&a[i..j]` | In bounds (and on char boundaries) |
| `n as u8` | The value fits |
| `f32`/`f64` arithmetic | The result is not NaN |

Rust checks indexing at run time always, and overflow only in debug builds (release wraps). Rattle checks nothing at run time: each operator is a goal, so a verified binary pays no check and can't fail one. Use `wrapping_add` and friends to opt into wrapping, and `std::num::MaybeNan<f64>` to allow NaN. `prove!` states a fact once for several goals.

```rust
fn mid(a: u8, b: u8) -> u8 {
    let (left, right) = (a / 2, b / 2);
    prove! { left + right < 256 };
    left + right
}
```

> **Gotcha:** Without `#![targets("x86_64-linux")]` in the crate root, every goal must also hold for a 32-bit `usize`, so a goal that relies on `usize` being 64 bits stays open.

## Types: linear, sized, aborting

| Kind | Out of scope | Rust analogue |
|---|---|---|
| Linear (default) | Compile error | none |
| `Drop` | Dropped, destructor runs | every Rust type |
| `Copy` | Nothing; duplicated freely | `Copy` |

A linear value must be consumed exactly once — for example by a pattern naming all its fields. Generic code that drops a `T` needs `T: Drop`. Panics never unwind: the process dies with `SIGILL` and no destructor runs; a stack overflow dies with `SIGTRAP`. `str`, `[T]` and `dyn Trait` are not types — `&[T]` and `Box<dyn Trait>` are two-word library structs.

```rust
struct Ticket(u8); // linear

#[derive(Drop)] // affine, like Rust
struct Pause {
    is_over: bool,
}

fn main() -> u8 {
    let t = Ticket(7);
    let Ticket(number) = t; // consumes t
    number // exit status
}
```

> **Gotcha:** A `for` loop drops its iterator, so it can't yield linear items — use `while let`. Linearity also doesn't stop leaks: an `Rc` cycle or a static still loses a value.

## Invariants and models

| Construct | Purpose |
|---|---|
| `ghost name: { P }` field | Type invariant; exists only in proofs |
| `impl Model` | The math value contracts see |
| `Seen<T>` | Zero-size snapshot of an old value |

Code that builds or changes a value proves its invariant; code that holds one assumes it. The model lets contracts talk about a type as, say, a number or a list instead of its fields — which is why `new` below can just say `result ≡ 0`.

```rust
use std::marker::Model;

#[derive(Drop)]
pub struct Even {
    n: u8,
    ghost even: { n % 2 ≡ 0 },
}

impl Model for Even {
    ghost Value = { ℕ };
    ghost Even = { λ n. n };
}
```

> **Note:** Traits get laws too: a handwritten `PartialEq` or `Ord` must prove it is lawful (e.g. transitive) in `proofs/Impls.antt`.

## Proofs in AnTT

| Tool | Use |
|---|---|
| `?` hole | Build prints what is needed there |
| default tactic | Tries every goal you haven't answered |
| `grind_qf` | Searches equalities and arithmetic |
| `proofs/Invariants.antt` | Loop invariants and termination measures |
| `axioms = [...]` | Opt in to excluded middle or choice |

For safe code the compiler handles memory reasoning and prints the remaining goals with the facts known at that point. Each function gets a generated record type of goals; a proof is a value of it, like filling in a struct. Most goals fall to the default tactic (`auto` from `Rattle.core.specs.Lemmas.Auto`, enabled in `proofs/Lib.antt`) once loops have invariants. This proof of `max` handles each branch of its `if`:

```text
pub max {𝓁} : needs.max-needs {𝓁}
max = record {
  returns = λ known.
    elim known.if-x-y.branch [
      | inl way ↦ grind_qf
      | inr way ↦ grind_qf
    ];
}
```

> **Warning:** Raw-pointer code needs a handwritten separation-logic proof, which is far more work than the tactic-driven goals of safe code.

## What you still trust

| Trusted | Why it matters |
|---|---|
| Front end (source to MIR) | Proofs are about MIR, not your source |
| AnTT kernel and caches | New, not read line by line |
| x86 and Linux models | Tested against hardware, not proved |
| Foreign-function contracts | Each becomes an axiom |
| Specs you read | A proof of the wrong spec still passes |

A verified program has no UB for any input or thread schedule and meets `main`'s contract — but it can still run out of stack, heap or threads, and the backend allows a stack overflow at any call. Rattle claims nothing about time, memory use or side channels. Missing today: `static mut`, `union`, `asm!`, procedural macros, build scripts, most library functional contracts, and debug line tables.

> **Gotcha:** Review contracts, not proofs — a contract can say less than it looks. In a pattern, `Some LIMIT` binds a new variable and matches any `Some`.

## Further reading

- [Rattle repository and README](https://github.com/anthropics/rattle) — goals, demos (verified zlib, compiler, ray tracer), open questions
- [A guide to Rattle](https://github.com/anthropics/rattle/blob/main/rattle/docs/GUIDE.md) — the tutorial this sheet follows
- [Rattle reference](https://github.com/anthropics/rattle/blob/main/rattle/docs/REFERENCE.md) — every clause and edge case
- [Threat model](https://github.com/anthropics/rattle/blob/main/rattle/docs/THREAT_MODEL.md) — trusted base and known holes
- [The Rust dialect](https://github.com/anthropics/rattle/blob/main/rattle/tests/dialect/README.md) — exact differences from rustc
- [AnTT primer](https://github.com/anthropics/rattle/blob/main/antt/docs/primer.md) — the proof language
