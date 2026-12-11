---
title: AI Engineering Roadmap
description: The ten areas of AI engineering — LLM fundamentals, prompting, embeddings, RAG, agents, evals, safety, serving, fine-tuning and architecture — each concept explained with why it matters.
cheatsheet:
  slug: ai-engineering-roadmap
  section: foundations
  summary: The AI engineering roadmap in ten stages, from transformers to production — what each concept is and why an engineer needs it.
  topicVersion: "Dec 2026"
  verifiedAgainst:
    - label: Vaswani et al. — Attention Is All You Need
      url: https://arxiv.org/abs/1706.03762
    - label: Liu et al. — Lost in the Middle
      url: https://arxiv.org/abs/2307.03172
    - label: Claude Docs — Context windows
      url: https://platform.claude.com/docs/en/build-with-claude/context-windows
    - label: Claude Docs — Prompt caching
      url: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
    - label: Claude Docs — Tool use overview
      url: https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
    - label: Anthropic — Building effective agents
      url: https://www.anthropic.com/engineering/building-effective-agents
    - label: Anthropic — Effective context engineering
      url: https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents
    - label: Anthropic — Contextual retrieval
      url: https://www.anthropic.com/news/contextual-retrieval
    - label: Microsoft Research — GraphRAG paper
      url: https://arxiv.org/abs/2404.16130
    - label: Cormack et al. — Reciprocal Rank Fusion
      url: https://plg.uwaterloo.ca/~gvcormac/cormacksigir09-rrf.pdf
    - label: Malkov & Yashunin — HNSW
      url: https://arxiv.org/abs/1603.09320
    - label: MCP specification
      url: https://modelcontextprotocol.io/specification/2026-07-28
    - label: A2A protocol
      url: https://a2a-protocol.org/latest/
    - label: OWASP Top 10 for LLM Applications
      url: https://genai.owasp.org/llm-top-10/
    - label: Kwon et al. — PagedAttention (vLLM)
      url: https://arxiv.org/abs/2309.06180
    - label: vLLM documentation
      url: https://docs.vllm.ai/
    - label: Hugging Face — Text Generation Inference
      url: https://github.com/huggingface/text-generation-inference
    - label: Hu et al. — LoRA
      url: https://arxiv.org/abs/2106.09685
    - label: Dettmers et al. — QLoRA
      url: https://arxiv.org/abs/2305.14314
    - label: Hinton et al. — Distilling the Knowledge in a Neural Network
      url: https://arxiv.org/abs/1503.02531
  lastVerified: 2026-12-05
  difficulty: intermediate
  tags: [ai, llm, rag, agents, evals, llmops, fine-tuning, roadmap]
  related:
    - foundations/ai-ml
    - foundations/ai-building-blocks
    - foundations/rag-retrieval
    - foundations/rag-evals
    - foundations/ai-agents
    - backend/mcp
    - data/pgvector
    - practices/owasp-llm-agentic
  video:
    youtube: TjctfERkcPo
    title: "AI Engineering Roadmap: What to Build Around the Model, in Order"
---

## Mental model

AI engineering is building reliable software around an unreliable
component. The model is a fixed, probabilistic function: tokens in,
a distribution over the next token out. Almost everything else on
this roadmap — prompts, retrieval, tools, evals, guardrails, serving —
exists to control what goes into that function and to measure and
constrain what comes out. Train the model last, not first.

## 01. LLM fundamentals

| Concept | What it is | Why it matters |
|---|---|---|
| Transformer | Stacked attention layers | Explains cost and context |
| Decoding | Choosing the next token | Controls randomness |
| Tokenization | Text to integer IDs | Unit of price and limits |
| Context window | Max tokens per call | Hard ceiling on input |

You don't need to train a model to be an AI engineer, but you do need
to know what it is doing, because every production symptom — cost,
latency, truncation, hallucination — traces back to these four ideas.

### Transformers and attention

A transformer turns each token into a vector, then runs it through
layers in which **self-attention** lets every token look at every
earlier token and mix in what is relevant. Decoder-only models (GPT,
Claude, Llama) predict one token at a time from everything before it.

**Why it matters:** attention compares every token with every other,
so compute grows roughly with the square of the sequence length. That
is why long prompts are slow and expensive, and why the KV cache
(section 08) exists.

### Inference and decoding

Each step, the model outputs a probability for every token in its
vocabulary. **Decoding** picks one: greedy takes the top token,
**temperature** flattens or sharpens the distribution, **top-p**
samples only from the smallest set covering probability _p_. The
chosen token is appended and the loop repeats.

```python
# One decoding step, conceptually
logits = model(tokens)  # score per vocab id
probs = softmax(logits / temperature)
next_id = sample_top_p(probs, p=0.9)
tokens.append(next_id)  # repeat until stop
```

**Why it matters:** generation is sequential, so output tokens cost
more time than input tokens. Long answers are slow answers.

### Tokenization

Models read **tokens**, not characters or words — subword pieces from
a fixed vocabulary (BPE and similar). Common English words are one
token; rare words, code, numbers and non-Latin scripts split into
several.

**Why it matters:** pricing, rate limits and context windows are all
counted in tokens, and every model family uses its own tokenizer.
Tokenization also explains classic failures such as miscounting the
letters in a word: the model never saw the letters.

### Context window and limits

The **context window** is the maximum tokens for input plus output in
one call. A separate **max output tokens** limit caps the reply. The
model is stateless: anything not in the window does not exist for it.

**Why it matters:** chat "memory" is your code resending history.
Long contexts also degrade: models recall facts at the start and end
of a long prompt better than those in the middle.

> **Gotcha:** A bigger context window is not free recall. Accuracy
> drops for material buried mid-prompt ("lost in the middle"), and
> you pay for every token on every call. Retrieve less, better.

## 02. Prompting and context

| Concept | Controls | Main tool |
|---|---|---|
| Prompting | The task | Instructions, examples |
| Context engineering | The whole input | Selection, ordering |
| Structured outputs | The output shape | JSON Schema |
| Constrained decoding | Which tokens are legal | Grammar masking |

The prompt is the only interface to the model's behavior that needs no
training, so it is where you start and where most quality is won.

### Prompting and in-context learning

A prompt combines a **system** message (role, rules, tone), the user
message, and optionally **few-shot examples**. Models learn the task
pattern from examples inside the prompt — **in-context learning** —
without any weight change. Asking for step-by-step reasoning, or
using a model with built-in extended thinking, improves multi-step
tasks.

```text
System: You classify support tickets.
Reply with one label: billing, bug, or other.

Ticket: "Charged twice this month"  -> billing
Ticket: "App crashes on login"      -> bug
Ticket: "{ticket}"                  ->
```

**Why it matters:** it is the cheapest, fastest lever — minutes to
change, no retraining, easy to version. Treat prompts as code: store
them in the repo and test them with evals (section 06).

### Context engineering

**Context engineering** is deciding everything the model sees on each
call: system prompt, tool definitions, retrieved documents, memory,
conversation history, and their order. The window is a budget; every
token competes for the model's attention.

**Why it matters:** in agents and RAG, the prompt you wrote is a small
fraction of the context. Most failures come from missing information,
stale history or noisy retrieval — not from wording. Curate, compact
and summarize old turns; put stable content first so it caches.

### Structured outputs and schemas

Ask the model to return data matching a **JSON Schema** instead of
prose, ideally through the provider's structured-output or tool-call
feature rather than "please reply in JSON".

```json
{
  "type": "object",
  "properties": {
    "label": {
      "enum": ["billing", "bug", "other"]
    },
    "confidence": { "type": "number" }
  },
  "required": ["label", "confidence"]
}
```

**Why it matters:** software consumes the output. A schema turns a
free-text model into a typed function you can validate, store and
branch on.

### Constrained decoding

**Constrained decoding** enforces a schema or grammar during
generation: at each step, tokens that would break the grammar are
masked out before sampling. Providers' strict structured-output modes
and open-source engines (vLLM, llama.cpp grammars) use it.

**Why it matters:** the output is guaranteed to parse, which removes
a whole class of retry loops.

> **Gotcha:** Valid JSON is not correct JSON. Constrained decoding
> guarantees the shape, never the values — a confident wrong `label`
> passes the schema. Validate business rules and measure accuracy
> with evals.

## 03. Representations

| Concept | Does | Example |
|---|---|---|
| Embeddings | Text to a meaning vector | 1024 floats |
| Similarity search | Nearest vectors | Cosine, top k |
| Vector database | Index for fast ANN | pgvector, HNSW |
| Hybrid retrieval | Vectors plus keywords | Fused with RRF |

Retrieval is how you give a model knowledge it was never trained on.
It rests on representing text as numbers you can compare.

### Embeddings

An **embedding model** maps text (or images) to a fixed-length vector
where similar meanings land close together. It is a different, much
cheaper model than the chat LLM.

**Why it matters:** embeddings power semantic search, RAG,
deduplication, clustering, classification and recommendations —
matching "refund policy" to "how do I get my money back" with no
shared words.

> **Warning:** Vectors from different embedding models — or versions
> of one model — are not comparable. Changing the model means
> re-embedding the entire corpus; store the model name with each
> vector.

### Similarity search

Compare a query vector with stored vectors using **cosine similarity**
(angle), **dot product**, or **Euclidean distance**, and return the
top _k_. For normalized vectors, cosine and dot product rank the same.

```python
import numpy as np

def cosine(a, b):
    return a @ b / (np.linalg.norm(a)
                    * np.linalg.norm(b))

# 1.0 = same direction, 0 = unrelated
```

**Why it matters:** "top k by similarity" is the core retrieval
primitive. Choose _k_ deliberately: too low misses evidence, too high
floods the context.

### Vector databases

Exact search compares the query with every vector, which does not
scale. A **vector database** or index uses **approximate nearest
neighbor** (ANN) structures such as **HNSW** graphs or IVF clusters
to search millions of vectors in milliseconds, trading a little recall
for speed. Options range from Postgres with pgvector to dedicated
stores.

**Why it matters:** it determines latency, cost and recall at scale,
and must support metadata filters (tenant, date, permissions) to be
usable in production.

### Hybrid retrieval

Combine **dense** (embedding) search with **sparse** keyword search
such as BM25, then merge the ranked lists — commonly with
**Reciprocal Rank Fusion**, which scores each document by
`sum(1 / (k + rank))` across lists (_k_ = 60 in the original paper).

**Why it matters:** embeddings miss exact tokens — error codes, SKUs,
names, acronyms — that keyword search finds trivially. Hybrid is the
sensible default for real corpora.

## 04. RAG

| Stage | Purpose | Failure if skipped |
|---|---|---|
| Chunking | Retrievable units | Wrong or partial context |
| Hybrid search | Recall | Missed exact matches |
| Reranking | Precision | Noise in top k |
| Query rewriting | Match user intent | Vague queries fail |
| GraphRAG | Cross-document reasoning | No global answers |

**Retrieval-augmented generation** retrieves relevant passages at
query time and puts them into the prompt, so the model answers from
your data with citations. It is the default way to add private or
fresh knowledge — cheaper and more updatable than fine-tuning.

### Chunking

Split documents into passages before embedding. Strategies: fixed
token windows with overlap, structure-aware splits on headings or
paragraphs, and semantic splits. Prepending a short document-level
context to each chunk ("contextual retrieval") reduces orphaned
chunks.

**Why it matters:** the chunk is the unit of retrieval. Too large and
it dilutes the embedding and wastes context; too small and it loses
the surrounding meaning. Most RAG quality is decided here.

### Hybrid search

The retrieval step of RAG, applied: run vector and keyword search in
parallel, fuse with RRF, and apply metadata filters, especially access
control, before anything reaches the model.

**Why it matters:** users search with exact identifiers as often as
with concepts. A retrieval miss cannot be fixed by the generator.

### Reranking

Retrieve generously (say top 50), then re-score candidates with a
**cross-encoder reranker** that reads query and passage together, and
keep the best few.

```text
query -> hybrid search      -> top 50
top 50 -> cross-encoder     -> top 5
top 5 + question -> LLM     -> cited answer
```

**Why it matters:** bi-encoder embeddings are fast but coarse.
Rerankers are slower but much more precise, and they only run on a
short list — the best quality-per-millisecond step in most pipelines.

### Query rewriting

Transform the user's input before retrieval: resolve "it" and "that"
from chat history, expand acronyms, split multi-part questions into
sub-queries, or generate a hypothetical answer and search with that
(HyDE).

**Why it matters:** real queries are short, ambiguous and
conversational. The literal text of turn five of a chat is rarely a
good search query.

### GraphRAG

**GraphRAG** builds a knowledge graph of entities and relationships
from the corpus with an LLM, groups it into communities, and
pre-summarizes them. Queries can then traverse relations or use
community summaries.

**Why it matters:** chunk retrieval answers local questions ("what is
the refund window?") but fails at global ones ("what are the main
themes across all incident reports?"). The cost is a much more
expensive indexing step.

> **Gotcha:** RAG does not stop hallucination by itself. If retrieval
> returns the wrong chunk, the model answers confidently from it.
> Evaluate retrieval (recall at _k_) separately from generation
> (faithfulness).

## 05. Tools and agents

| Concept | Gives the model | Risk |
|---|---|---|
| Tool calling | Actions and live data | Wrong arguments |
| Agentic workflows | Multi-step autonomy | Loops, cost |
| Memory and state | Continuity | Stale or leaked data |
| MCP | Standard tool plug-ins | Untrusted servers |
| A2A | Agent-to-agent calls | Trust boundaries |
| Human-in-the-loop | Oversight | Approval fatigue |

An LLM can only emit text. Tools turn that text into actions, and an
**agent** is an LLM deciding which tools to call, in a loop, until the
task is done.

### Tool and function calling

You describe tools with a name, a description and a JSON Schema for
arguments. The model replies with a structured **tool call**; your
code executes it and returns the result in the next message.

```python
tools = [{
    "name": "get_weather",
    "description": "Current weather for a city",
    "input_schema": {
        "type": "object",
        "properties": {
            "city": {"type": "string"},
        },
        "required": ["city"],
    },
}]
# Model emits: get_weather(city="Kyiv")
# Your code runs it and returns the result
```

**Why it matters:** this is how models reach live data, databases and
APIs. The model never executes anything — your code does, so your code
owns validation and permissions.

### Agentic workflows

A spectrum: **workflows** follow code-defined paths (prompt chaining,
routing, parallelization, orchestrator-workers, evaluator-optimizer);
**agents** let the model choose the next step in a loop of
think → call tool → observe.

```python
while True:
    reply = llm(messages, tools)
    if not reply.tool_calls:
        break                  # final answer
    for call in reply.tool_calls:
        result = run_tool(call)
        messages.append(result)
```

**Why it matters:** agents solve open-ended tasks, but each step
compounds error, latency and cost. Use the simplest pattern that
works; reach for a full agent only when the path cannot be predicted.

> **Warning:** Always cap an agent loop — maximum steps, tokens,
> wall-clock time and spend. An agent that retries a failing tool
> forever is a billing incident.

### Agent memory and state

**Short-term memory** is the conversation in the context window,
compacted or summarized as it grows. **Long-term memory** persists
facts across sessions in files, a database or a vector store, written
and read through tools. **State** is the task's progress: plan, step,
intermediate results.

**Why it matters:** the model is stateless, so continuity is
something you build. Persisted state also lets long tasks resume after
a crash instead of starting over.

### MCP

The **Model Context Protocol** is an open standard for connecting
models to tools and data. An MCP **server** exposes tools, resources
and prompts; any MCP-capable **client** (an IDE, a chat app, your
agent) can use it.

**Why it matters:** it replaces one custom integration per app per
service with one server per service. Write a GitHub integration once;
every MCP client can use it.

### A2A and interoperability

**Agent2Agent (A2A)** is an open protocol for agents to discover and
call each other. An agent publishes an **Agent Card** describing its
skills and endpoint; other agents send it tasks and receive results,
whatever framework built either side. MCP connects an agent to tools;
A2A connects agents to agents.

**Why it matters:** systems increasingly span teams and vendors. A
shared protocol avoids building a bespoke bridge for every pair of
agents.

### Human-in-the-loop

Pause for a person at high-stakes points: approving a payment, a
destructive command, an outgoing email; or reviewing low-confidence
results. Design the interrupt and resume as part of agent state.

**Why it matters:** it bounds the damage of a wrong action and builds
the trust needed to grant more autonomy later. Ask rarely and
meaningfully, or people approve without reading.

## 06. Evaluation

| Concept | Answers | When |
|---|---|---|
| Evals | Is it good enough? | Every change |
| Test datasets | Good on what inputs? | Built continuously |
| Online metrics | Good for real users? | In production |
| Tracing | Why did this one fail? | Debugging |

LLM output is non-deterministic and open-ended, so you cannot assert
`output == expected`. Evals are the test suite of AI engineering, and
the thing that separates a demo from a product.

### Evals

An **eval** runs your system over a set of inputs and scores the
outputs: exact or regex match, code checks (valid JSON, test passes),
semantic similarity, or **LLM-as-judge** with a written rubric. Run
them in CI on every prompt, model or retrieval change.

```python
def eval_case(case):
    out = system(case["input"])
    return {
        "valid": is_json(out),
        "correct": out["label"]
                   == case["label"],
        "judge": judge(rubric, case, out),
    }
```

**Why it matters:** without evals, every prompt change is a guess, and
every model upgrade a gamble. Evals let you swap models and prompts
with evidence.

> **Gotcha:** An LLM judge has biases — position, verbosity, and a
> preference for its own style. Calibrate it against human labels on a
> sample before trusting its scores.

### Test datasets

A versioned set of realistic inputs with expected outputs or grading
criteria: common cases, edge cases, adversarial inputs, and every bug
you have fixed. Seed it from production logs, not only from what you
imagined.

**Why it matters:** an eval is only as good as its data. A dataset
that grows with each failure becomes a regression suite.

### Online metrics

Measure the live system: thumbs up and down, edits to generated text,
task completion, escalation to a human, retention — plus latency,
tokens and cost per request. A/B test prompt and model changes.

**Why it matters:** offline evals approximate users; online metrics
are users. They catch drift — changed inputs, a silently updated model
— that a fixed dataset misses.

### Tracing and debugging

A **trace** records every step of one request: prompts, retrieved
chunks, tool calls, model outputs, tokens and latency per span. Tools
built on OpenTelemetry make traces searchable.

**Why it matters:** "the answer was wrong" is not debuggable; "the
retriever returned the 2022 policy" is. Traces turn failures into eval
cases.

## 07. Safety

| Concept | Protects against | Layer |
|---|---|---|
| Guardrails | Bad inputs and outputs | Around the model |
| AI security | Leaks, abuse, cost attacks | Whole system |
| Prompt-injection defense | Hijacked instructions | Architecture |

A model will follow instructions found in any text it reads. Safety is
designing the system so that this is not catastrophic.

### Guardrails

Checks before and after the model: input filters (topic, PII,
toxicity, jailbreak classifiers) and output validators (schema,
policy, PII redaction, groundedness against sources). Fail closed with
a safe fallback.

**Why it matters:** the model's own refusals are probabilistic.
Deterministic checks in code give guarantees the model cannot.

### AI security

The OWASP Top 10 for LLM applications lists the main risks, including
prompt injection, sensitive information disclosure, supply-chain
risks, improper output handling, excessive agency, system-prompt
leakage, misinformation and unbounded consumption.

**Why it matters:** LLM features add a new attack surface — any text
reaching the model is potential code. Treat model output as untrusted
user input: never pass it straight into SQL, a shell or HTML.

### Prompt-injection defense

**Direct injection** is a user overriding your instructions;
**indirect injection** hides instructions in content the model reads —
web pages, emails, documents, tool results. No prompt reliably
prevents it, so defend with architecture: least-privilege tools,
separating trusted and untrusted content, human approval for
consequential actions, and output filtering.

**Why it matters:** an agent that reads email and can send email can
be told, by an email, to forward your inbox.

> **Warning:** Never let one agent combine all three: access to
> private data, exposure to untrusted content, and a way to send data
> out. Remove at least one, or require human approval.

## 08. LLMOps and serving

| Concept | Optimizes | Typical lever |
|---|---|---|
| Model routing | Quality per dollar | Small model first |
| Caching | Latency, cost | Prompt and response cache |
| vLLM / TGI | Self-hosted throughput | Paged KV cache |
| Quantization, batching | GPU efficiency | 4/8-bit, continuous batching |
| Lifecycle | Safe change | Version, eval, roll out |

Production turns quality into a three-way trade between quality,
latency and cost — measured per request, at scale.

### Model selection and routing

Choose the smallest, cheapest model that passes your evals, per task.
A **router** sends easy requests to a small, fast model and hard ones
to a frontier model, with fallbacks to another model or provider on
errors or overload.

**Why it matters:** price and latency differ by an order of magnitude
or more across model tiers, and most traffic is easy.

### Caching, latency and cost

**Prompt caching** reuses the processed prefix of a prompt — system
prompt, tools, long documents — across calls at a lower price and
latency. **Response caching** returns stored answers for repeated (or,
semantically, similar) queries. **Streaming** shows tokens as they
generate, cutting perceived latency.

**Why it matters:** in agents, the same long prefix is resent on
every step; caching it often cuts input cost dramatically. Track
time-to-first-token and cost per task, not only per call.

> **Gotcha:** Prompt caching matches an exact prefix. A timestamp or
> request ID at the top of the system prompt invalidates the cache on
> every call — keep stable content first, variable content last.

### vLLM and TGI

Open-source servers for self-hosted models with an OpenAI-compatible
API. **vLLM** introduced **PagedAttention**, which stores the KV cache
— the attention state kept for tokens already processed — in pages
like virtual memory, so many requests share GPU memory efficiently.
Hugging Face's **TGI** pioneered the same class of serving and is now
in maintenance mode, with vLLM and SGLang as the recommended engines.

**Why it matters:** self-hosting is for data residency, cost at high
volume, or custom models. Naive serving wastes most GPU memory; these
engines multiply throughput.

### Quantization and batching

**Quantization** stores weights at lower precision (16-bit down to 8-
or 4-bit), shrinking memory and speeding inference at a small quality
cost. **Continuous batching** adds and removes requests from the
running GPU batch at every token step instead of waiting for a whole
batch to finish.

**Why it matters:** quantization decides which GPU a model fits on;
batching decides how many users that GPU serves. Re-run evals after
quantizing — the quality loss is task-dependent.

### Production lifecycle

Version prompts, models, retrieval configuration and datasets
together. Ship changes behind evals, then shadow traffic or a canary,
then full rollout; monitor quality, cost and safety; feed failures
back into the dataset.

**Why it matters:** a pinned model alias can be retired, a prompt
tweak can regress a different task. Without versioning you cannot say
which combination produced a given answer.

## 09. Adaptation

| Technique | Changes | Cost |
|---|---|---|
| Fine-tuning | All weights | High compute, data |
| PEFT | A few extra parameters | Low |
| LoRA / QLoRA | Low-rank adapters | One GPU, often |
| Distillation | A smaller student model | Data from a teacher |

Fine-tuning changes **how** a model behaves — format, style, a narrow
skill — far more reliably than **what** it knows. Exhaust prompting
and RAG first; fine-tune when evals show they have plateaued.

### Fine-tuning

Continue training a pretrained model on your own examples:
**supervised fine-tuning** on input-output pairs, or **preference
tuning** (RLHF, DPO) on pairs of better and worse answers.

**Why it matters:** it bakes in a consistent format or behavior that
would otherwise need long prompts, so it can cut tokens and latency.
It needs clean data and evals, and must be redone for each new base
model.

> **Gotcha:** Fine-tuning is a poor way to add facts. The model learns
> them unreliably, cannot cite them, and they go stale. Put knowledge
> in RAG; put behavior in fine-tuning.

### PEFT

**Parameter-efficient fine-tuning** freezes the base model and trains
only a small set of added parameters — adapters, prompt tuning, LoRA.

**Why it matters:** training and storage costs drop by orders of
magnitude, and one base model can serve many small task-specific
adapters.

### LoRA and QLoRA

**LoRA** adds a pair of small low-rank matrices beside chosen weight
matrices and trains only those; the update `W + B·A` can be merged
back into the weights for zero inference overhead. **QLoRA** does the
same on top of a base model quantized to 4-bit, letting large models
be fine-tuned on a single GPU.

```text
W: d x d, frozen
A: r x d, trained  (r small, e.g. 8-64)
B: d x r, trained
W' = W + B @ A
```

**Why it matters:** this is the default way to fine-tune open models
today, and adapters are small enough to version like code.

### Distillation

Train a small **student** model to imitate a large **teacher**: on
the teacher's outputs, or on its full probability distributions.

**Why it matters:** you prototype with a frontier model, then distill
the narrow task into a model that is far cheaper and faster to serve.
Check the provider's terms before training on its outputs.

## 10. Advanced

| Concept | Extends | Example |
|---|---|---|
| Multimodal AI | Beyond text | Images, audio, PDFs |
| Knowledge graphs | Explicit relations | Entity graphs |
| AI app architecture | Components to system | Gateway, orchestrator |
| Product integration | System to value | UX, feedback loops |

The last stage is putting the pieces together into products that
handle more than text and survive real users.

### Multimodal AI

Models that accept images, audio, video or documents alongside text,
and sometimes produce them: document and screenshot understanding,
speech-to-text and text-to-speech for voice agents, image generation.

**Why it matters:** most business data is not plain text — scanned
PDFs, charts, calls. Multimodal input removes brittle OCR and parsing
pipelines, at a higher token cost per input.

### Knowledge graphs

A graph of entities and typed relationships ("Alice — manages →
Payments team"), stored in a graph database or ontology, and built
by hand or extracted with an LLM.

**Why it matters:** graphs answer multi-hop and aggregate questions
precisely and explainably, and constrain an LLM with facts it can
query rather than recall. They power GraphRAG.

### AI app architecture

A typical production layout: an API or **gateway** (auth, rate
limits, routing, logging), an **orchestrator** (workflow or agent
loop), a **retrieval** layer, **tools** behind MCP or internal APIs,
**guardrails** on both sides, **memory/state** storage, and an
**observability and eval** pipeline across all of it.

```text
client -> gateway -> guardrails (in)
       -> orchestrator <-> retrieval, tools
       -> model router -> LLM
       -> guardrails (out) -> client
traces + evals over every hop
```

**Why it matters:** clear boundaries let you swap a model, a vector
store or a provider without rewriting the app — and the model will
change more often than anything else.

### Product integration

Ship AI where it removes a real step for the user. Design for wrong
answers: show sources, make output editable, offer undo, give a
graceful fallback, and capture feedback that flows into evals.

**Why it matters:** user trust is earned by how the product behaves
when the model is wrong — and it will sometimes be wrong. The
feedback loop is what makes the system better over time.

## Further reading

- [Attention Is All You Need](https://arxiv.org/abs/1706.03762) — the
  transformer paper
- [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
  — workflows versus agents, with patterns
- [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- [Contextual retrieval](https://www.anthropic.com/news/contextual-retrieval)
  — chunk context, hybrid search and reranking
- [GraphRAG](https://arxiv.org/abs/2404.16130) — graph-based
  query-focused summarization
- [Model Context Protocol](https://modelcontextprotocol.io/) and
  [A2A protocol](https://a2a-protocol.org/latest/)
- [OWASP Top 10 for LLM Applications](https://genai.owasp.org/llm-top-10/)
- [vLLM documentation](https://docs.vllm.ai/) and the
  [PagedAttention paper](https://arxiv.org/abs/2309.06180)
- [LoRA](https://arxiv.org/abs/2106.09685) and
  [QLoRA](https://arxiv.org/abs/2305.14314)
- Related sheets: [RAG retrieval](/foundations/rag-retrieval/),
  [RAG evals](/foundations/rag-evals/),
  [AI agents](/foundations/ai-agents/), [MCP](/backend/mcp/)
