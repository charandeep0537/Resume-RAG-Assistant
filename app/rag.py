"""
Core RAG logic: embed a query, retrieve the top-k most relevant chunks from
the FAISS index, build a grounded prompt, and call the LLM for a final answer.
"""
import os
import pickle

import faiss
import numpy as np
from sentence_transformers import SentenceTransformer
from groq import Groq

INDEX_DIR = os.path.join(os.path.dirname(__file__), "..", "index")
EMBEDDING_MODEL = "all-MiniLM-L6-v2"
GROQ_MODEL = "llama-3.3-70b-versatile"
TOP_K = 3

_embedder = None
_index = None
_chunks = None


def _lazy_load():
    """Load the embedding model and FAISS index once, on first use."""
    global _embedder, _index, _chunks
    if _embedder is None:
        _embedder = SentenceTransformer(EMBEDDING_MODEL)
    if _index is None:
        index_path = os.path.join(INDEX_DIR, "faiss.index")
        if not os.path.exists(index_path):
            raise RuntimeError("No index found. Run `python -m app.ingest` first.")
        _index = faiss.read_index(index_path)
        with open(os.path.join(INDEX_DIR, "chunks.pkl"), "rb") as f:
            _chunks = pickle.load(f)


def retrieve(query: str, top_k: int = TOP_K):
    """Return the top_k chunks most semantically similar to the query."""
    _lazy_load()
    query_vec = _embedder.encode([query], normalize_embeddings=True)
    query_vec = np.array(query_vec, dtype="float32")
    scores, indices = _index.search(query_vec, top_k)

    results = []
    for score, idx in zip(scores[0], indices[0]):
        if idx == -1:
            continue
        chunk = _chunks[idx]
        results.append({"text": chunk["text"], "source": chunk["source"], "score": float(score)})
    return results


def build_prompt(query: str, context_chunks: list) -> str:
    context = "\n\n".join(f"[{c['source']}] {c['text']}" for c in context_chunks)
    return f"""You are an assistant answering questions about CharanDeep Danthika's resume and projects.
Use ONLY the context below to answer. If the answer isn't in the context, say you don't have that information.

Context:
{context}

Question: {query}

Answer concisely, in 2-4 sentences:"""


def generate_answer(query: str, context_chunks: list) -> str:
    api_key = os.environ.get("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY environment variable is not set.")
    client = Groq(api_key=api_key)

    prompt = build_prompt(query, context_chunks)
    response = client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[{"role": "user", "content": prompt}],
    )
    return response.choices[0].message.content.strip()


def answer_question(query: str, top_k: int = TOP_K) -> dict:
    """Full RAG pipeline: retrieve -> augment -> generate."""
    chunks = retrieve(query, top_k=top_k)
    if not chunks:
        return {"answer": "I couldn't find anything relevant in the indexed documents.", "sources": []}
    answer = generate_answer(query, chunks)
    sources = sorted({c["source"] for c in chunks})
    return {"answer": answer, "sources": sources, "retrieved_chunks": chunks}
