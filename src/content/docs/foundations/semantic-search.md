---
title: Semantic Search
description: Search by meaning — keyword vs semantic search and when to use each, what embeddings are and how models make them, similarity metrics, exact and approximate vector search, and hybrid search with pgvector.
cheatsheet:
  slug: semantic-search
  section: foundations
  summary: Search by meaning — embeddings, similarity metrics, exact vs approximate vector search, and hybrid keyword + vector search in pgvector.
  topicVersion: "Dec 2026 · pgvector 1.0"
  verifiedAgainst:
    - label: Sentence Transformers — Semantic Search
      url: https://github.com/UKPLab/sentence-transformers/blob/master/examples/sentence_transformer/applications/semantic-search/README.md
    - label: Sentence Transformers — Retrieve & Re-Rank
      url: https://github.com/UKPLab/sentence-transformers/blob/master/examples/sentence_transformer/applications/retrieve_rerank/README.md
    - label: Sentence Transformers — Computing Embeddings
      url: https://github.com/UKPLab/sentence-transformers/blob/master/examples/sentence_transformer/applications/computing-embeddings/README.rst
    - label: Sentence Transformers — Pretrained Models
      url: https://github.com/UKPLab/sentence-transformers/blob/master/docs/sentence_transformer/pretrained_models.md
    - label: pgvector README (v1.0.0)
      url: https://github.com/pgvector/pgvector/blob/v1.0.0/README.md
    - label: pgvector-python — Reciprocal Rank Fusion example
      url: https://github.com/pgvector/pgvector-python/blob/master/examples/hybrid_search/rrf.py
    - label: PostgreSQL 18 — Full Text Search (source)
      url: https://github.com/postgres/postgres/blob/REL_18_STABLE/doc/src/sgml/textsearch.sgml
    - label: Anthropic — Introducing Contextual Retrieval
      url: https://www.anthropic.com/engineering/contextual-retrieval
  lastVerified: 2026-12-09
  difficulty: intermediate
  tags: [semantic-search, embeddings, vector-search, hybrid-search, pgvector, full-text-search]
  related:
    - foundations/rag-retrieval
    - foundations/rag-evals
    - data/pgvector
    - data/postgresql
    - foundations/ai-ml
  video:
    youtube: ma33iB3qhQM
    title: "Semantic Search in Postgres: pgvector, Hybrid Search and Recall"
---

## Mental model

Semantic search ranks by distance, not by shared words. An embedding
model turns every text into a point in space so that similar meanings
land close together; the query becomes a point too, and searching is
finding its nearest neighbours. Two things follow. There is always a
nearest neighbour, so you get results even when nothing relevant
exists. And a rare exact string such as an error code carries little
meaning, so semantic search is weakest exactly where keyword search
is strongest — which is why production search usually runs both.

## Keyword vs semantic search

| | Keyword (lexical) | Semantic (dense) |
|---|---|---|
| Matches on | Shared words | Closeness of meaning |
| Finds | Exact terms, IDs, codes | Synonyms, paraphrase, typos |
| Misses | Synonyms, acronyms | Rare exact strings |
| No good match | Returns nothing | Still returns top k |
| Index | Inverted (GIN) | Vector (HNSW) |

Keyword search normalizes text to word stems and looks for literal
matches, so "laptops" finds "laptop" but never "notebook computer".
Semantic search has no notion of a match at all: it only orders
documents by how close they are to the query.

```sql
SELECT to_tsvector('english',
    'Notebook computers on sale')
  @@ plainto_tsquery('english', 'laptops');
-- false: no shared word stem

SELECT to_tsvector('english', 'Cheap laptop bags')
  @@ plainto_tsquery('english', 'laptops');
-- true: both stem to 'laptop'
```

> **Gotcha:** For a query like "Error code TS-999" an embedding model
> finds content about error codes in general and can miss the one
> document containing `TS-999`. Identifiers need keyword search.

## When to use which

| Queries look like | Reach for |
|---|---|
| Questions in natural language | Semantic, or hybrid |
| SKUs, error codes, names, quotes | Keyword |
| A mix, or you do not know yet | Hybrid — the safe default |
| "More like this", near-duplicates | Semantic |
| Status, date, owner, price | Plain `WHERE` and B-tree |

Semantic search pays off when users and authors use different words
for the same thing. It costs an embedding call per query, a vector
index, and a re-embed of everything when you change models. Two
shapes need different models: _symmetric_ search compares like with
like (question to similar question), _asymmetric_ search matches a
short query to a longer passage that answers it.

```text
"error E1432 on login"        -> keyword
"why can't I sign in?"        -> semantic
"E1432 can't sign in"         -> hybrid
"tickets similar to #812"     -> semantic
"open tickets from last week" -> WHERE
```

## Embeddings

| Term | Meaning |
|---|---|
| Embedding | Fixed-length list of floats for one text |
| Dimensions | Its length; 384 for `all-MiniLM-L6-v2` |
| Embedding model | Text in, vector out; not a chat model |
| Vector space | Where distance stands for difference in meaning |

An embedding is the model's summary of a text as coordinates. No
single number means anything on its own; only distances between
vectors do. The query must be embedded into the same space as the
corpus, so use one model for both — vectors from two models are not
comparable, even at the same length.

```python
from sentence_transformers import (
    SentenceTransformer,
)
model = SentenceTransformer(
    "sentence-transformers/all-MiniLM-L6-v2")
emb = model.encode([
    "The weather is lovely today.",
    "It's so sunny outside!",
    "He drove to the stadium.",
])
print(emb.shape)  # (3, 384)
print(model.similarity(emb, emb)[0])
# tensor([1.0000, 0.6660, 0.1046])
```

## How a model makes an embedding

| Step | What happens |
|---|---|
| Prompt | Some models prepend `query: ` or `passage: ` |
| Tokenize | Text becomes tokens, cut at the model's limit |
| Transformer | One context-aware vector per token |
| Pool | Mean (or CLS, or last token) gives one vector |
| Normalize | Optional: scale to length 1 |

This design is a _bi-encoder_: documents are embedded once at ingest,
each on its own, and only the query is embedded at search time. That
makes search a cheap vector comparison, and also coarse — the model
never reads query and document together. A chat model does not read
your stored vectors either: you retrieve the matching _text_ and put
that in the prompt.

```python
import numpy as np

tokens = np.array([[1.0, 3.0],   # "heat"
                   [3.0, 1.0]])  # "pump"
v = tokens.mean(axis=0)          # pool: [2. 2.]
v = v / np.linalg.norm(v)        # length 1
print(v.round(3))                # [0.707 0.707]
```

> **Gotcha:** Input past the limit is silently truncated —
> `all-MiniLM-L6-v2` keeps the first 256 tokens. Embed a ten-page
> document whole and you have indexed its opening paragraphs. Split
> long text into chunks and embed each.

## Measuring similarity

| Metric | pgvector | Reads as |
|---|---|---|
| Cosine similarity | `1 - (a <=> b)` | Angle; ignores length |
| Dot product | `(a <#> b) * -1` | Angle and length |
| Euclidean (L2) | `a <-> b` | Straight-line distance |

Use the metric the model was trained for; its model card says which.
Many models emit vectors of length 1, and for those all three metrics
produce the same ranking, so pick the cheapest: dot product.
Similarity is higher-is-closer, distance is lower-is-closer, and SQL
operators return distances.

```python
import numpy as np

a = np.array([3.0, 4.0])
b = np.array([4.0, 3.0])
na, nb = np.linalg.norm(a), np.linalg.norm(b)
print(a @ b)              # 24.0  dot product
print(a @ b / (na * nb))  # 0.96  cosine
print((a / na) @ (b / nb))  # 0.96  dot, length 1
```

> **Gotcha:** Scores are not calibrated. In the Sentence Transformers
> example the best hit scores 0.59 for one query and 0.38 for
> another, both correct. A fixed cut-off like `> 0.8` drops good
> answers; tune thresholds per model on your own data.

## Vector search: exact and approximate

| Method | How it searches | Trade-off |
|---|---|---|
| Exact (kNN) | Compares the query to every vector | Perfect recall, linear cost |
| HNSW | Walks a multilayer graph | Best speed-recall; more memory |
| IVFFlat | Probes the nearest clusters | Smaller, faster build; lower recall |

Exact search is the baseline and is fine for small corpora — Sentence
Transformers uses it for up to about a million entries in memory.
Beyond that an approximate nearest neighbour (ANN) index answers in
milliseconds by skipping most vectors, and can miss true neighbours.
_Recall_ is the share of the true top k the index returned; every ANN
index has a knob that trades recall for speed.

```python
import numpy as np

docs = np.array([[1, 0], [0.8, 0.6], [0, 1]])
q = np.array([0.6, 0.8])
scores = docs @ q         # cosine: unit vectors
top = np.argsort(-scores)[:2]
print(top, scores[top])   # [1 2] [0.96 0.8 ]
```

> **Note:** An ANN index changes answers, not just speed. pgvector:
> "you will see different results for queries after adding an
> approximate index."

## pgvector: store and search

| Piece | SQL |
|---|---|
| Column | `embedding vector(384)` |
| Cosine distance | `embedding <=> $1` |
| Top k | `ORDER BY embedding <=> $1 LIMIT 10` |
| ANN index | `USING hnsw (embedding vector_cosine_ops)` |
| Recall knob | `SET hnsw.ef_search = 100` (default 40) |

pgvector adds a `vector` type and distance operators to PostgreSQL,
so embeddings live beside the rows they describe. Without an index a
query is an exact scan; with HNSW the same query becomes approximate.
Build the index with the operator class that matches the operator
you query with. The examples use three dimensions to stay readable.

```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE docs (
  id bigint GENERATED ALWAYS AS IDENTITY
     PRIMARY KEY,
  content text NOT NULL,
  embedding vector(3) NOT NULL
);
INSERT INTO docs (content, embedding) VALUES
  ('Sizing a heat pump', '[1,0,1]'),
  ('Home battery storage', '[0,1,0]');
CREATE INDEX ON docs
  USING hnsw (embedding vector_cosine_ops);
```

```sql
SELECT id, content,
  1 - (embedding <=> '[1,0,0.9]') AS similarity
FROM docs
ORDER BY embedding <=> '[1,0,0.9]'
LIMIT 5;
```

> **Gotcha:** The index is used only for `ORDER BY` a distance
> operator, ascending, with a `LIMIT`. `ORDER BY 1 - (embedding <=>
> q) DESC` returns the same rows through a full scan.

## Hybrid search

| Piece | Role |
|---|---|
| `tsvector` column + GIN index | Keyword candidates |
| `ts_rank_cd(tsv, query)` | Keyword rank |
| Vector `ORDER BY … LIMIT` | Semantic candidates |
| `sum(1.0 / (k + rank))` | Reciprocal rank fusion |

Run both searches, take the top 20 of each, and merge. The scores
cannot be added — a cosine distance and a text rank are on unrelated
scales — so reciprocal rank fusion (RRF) uses only positions: each
list contributes `1 / (k + rank)`, with `k = 60` in pgvector's
example. A document found by both lists outranks one found by either.

```sql
ALTER TABLE docs ADD COLUMN tsv tsvector
  GENERATED ALWAYS AS
  (to_tsvector('english', content)) STORED;
CREATE INDEX docs_tsv ON docs USING gin (tsv);
```

```sql
WITH sem AS (SELECT id, rank() OVER (
    ORDER BY embedding <=> '[1,0,0.9]') AS r
  FROM docs
  ORDER BY embedding <=> '[1,0,0.9]' LIMIT 20),
kw AS (SELECT id, rank() OVER (
    ORDER BY ts_rank_cd(tsv, q) DESC) AS r
  FROM docs,
    websearch_to_tsquery('english', 'pump') q
  WHERE tsv @@ q ORDER BY r LIMIT 20)
SELECT id, sum(1.0 / (60 + r)) AS score
FROM (SELECT * FROM sem UNION ALL
      SELECT * FROM kw) u
GROUP BY id ORDER BY score DESC LIMIT 5;
```

> **Tip:** Pass raw user input to `websearch_to_tsquery`. It accepts
> `"quoted phrases"`, `or` and `-exclude`, and never raises a syntax
> error; `to_tsquery` does.

## Rerank and measure

| Stage | Does |
|---|---|
| Retrieve | Hybrid search returns about 100 candidates |
| Rerank | A cross-encoder scores each against the query |
| Measure | Recall@k on queries with known answers |

A _cross-encoder_ reads the query and one document together, so it
judges relevance far better than comparing two precomputed vectors —
and is far too slow to run over a whole corpus. Use it only to
reorder the shortlist. Then measure: collect real queries, label the
documents that answer them, and track recall@k whenever you change
the model, the chunking or the index. The
[RAG retrieval](/foundations/rag-retrieval/) and
[retrieval evals](/foundations/rag-evals/) sheets go deeper.

```python
def recall_at_k(found, relevant, k=10):
    hits = set(found[:k]) & set(relevant)
    return len(hits) / len(relevant)

recall_at_k([7, 3, 9, 1], [3, 5], k=3)  # 0.5
```

## Further reading

- [Sentence Transformers — Semantic search](https://www.sbert.net/examples/sentence_transformer/applications/semantic-search/README.html)
- [Sentence Transformers — Retrieve and re-rank](https://www.sbert.net/examples/sentence_transformer/applications/retrieve_rerank/README.html)
- [pgvector README](https://github.com/pgvector/pgvector#readme)
- [pgvector-python — hybrid search examples](https://github.com/pgvector/pgvector-python/tree/master/examples/hybrid_search)
- [PostgreSQL — Full text search](https://www.postgresql.org/docs/18/textsearch.html)
- [Anthropic — Introducing contextual retrieval](https://www.anthropic.com/engineering/contextual-retrieval)
