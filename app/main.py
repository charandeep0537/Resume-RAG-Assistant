"""
FastAPI backend for the Resume RAG Assistant.

Endpoints:
  GET  /health          - liveness check
  POST /ask              - plain RAG: retrieve + generate
  POST /agent             - agentic: model decides when to call tools

Run locally:
    uvicorn app.main:app --reload
"""
import os
from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

from app.rag import answer_question
from app.agent import run_agent

app = FastAPI(title="Resume RAG Assistant", version="1.0")


class Query(BaseModel):
    question: str


@app.get("/", response_class=HTMLResponse)
def read_root():
    """Serves the interactive web interface."""
    html_path = os.path.join(os.path.dirname(__file__), "index.html")
    if os.path.exists(html_path):
        with open(html_path, "r", encoding="utf-8") as f:
            return f.read()
    return "<h1>Resume RAG Assistant API</h1>"


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/ask")
def ask(query: Query):
    """Straightforward RAG: retrieve relevant chunks, then generate an answer."""
    try:
        result = answer_question(query.question)
        return {"answer": result["answer"], "sources": result["sources"]}
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/agent")
def agent(query: Query):
    """Agentic endpoint: the model can choose to call the search tool (or
    other tools) one or more times before producing a final answer."""
    try:
        result = run_agent(query.question)
        return result
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))
