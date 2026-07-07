"""
Ingestion pipeline: reads raw text files from data/, splits them into chunks,
embeds each chunk with a local sentence-transformers model (free, no API calls),
and builds a FAISS index for fast semantic search.

Run this once (and again any time data/ changes):
    python -m app.ingest
"""
import os
import glob
import pickle

import faiss
import numpy as np
from sentence_transformers import SentenceTransformer
from langchain_text_splitters import RecursiveCharacterTextSplitter

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")
INDEX_DIR = os.path.join(os.path.dirname(__file__), "..", "index")
EMBEDDING_MODEL = "all-MiniLM-L6-v2"  # small, fast, runs on CPU

CHUNK_SIZE = 500
CHUNK_OVERLAP = 80


def load_documents():
    """Read every .txt file in data/ and tag each chunk with its source file."""
    docs = []
    for path in glob.glob(os.path.join(DATA_DIR, "*.txt")):
        with open(path, "r", encoding="utf-8") as f:
            text = f.read()
        docs.append({"source": os.path.basename(path), "text": text})
    return docs


def chunk_documents(docs):
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP,
        separators=["\n\n", "\n", ". ", " ", ""],
    )
    chunks = []
    for doc in docs:
        for piece in splitter.split_text(doc["text"]):
            chunks.append({"source": doc["source"], "text": piece})
    return chunks


def build_index():
    docs = load_documents()
    if not docs:
        raise RuntimeError(f"No .txt files found in {DATA_DIR}. Add resume/project text first.")

    chunks = chunk_documents(docs)
    print(f"Loaded {len(docs)} document(s) -> split into {len(chunks)} chunks")

    model = SentenceTransformer(EMBEDDING_MODEL)
    texts = [c["text"] for c in chunks]
    embeddings = model.encode(texts, show_progress_bar=True, normalize_embeddings=True)
    embeddings = np.array(embeddings, dtype="float32")

    # Inner product on normalized vectors == cosine similarity
    index = faiss.IndexFlatIP(embeddings.shape[1])
    index.add(embeddings)

    os.makedirs(INDEX_DIR, exist_ok=True)
    faiss.write_index(index, os.path.join(INDEX_DIR, "faiss.index"))
    with open(os.path.join(INDEX_DIR, "chunks.pkl"), "wb") as f:
        pickle.dump(chunks, f)

    print(f"Index built: {index.ntotal} vectors, dim={embeddings.shape[1]}")
    print(f"Saved to {INDEX_DIR}/")


if __name__ == "__main__":
    build_index()
