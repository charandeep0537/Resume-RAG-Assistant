"""
LLM abstraction base class.
Every LLM adapter (Groq, OpenAI, Gemini, Ollama) implements this interface.
Switching providers = changing LLM_PROVIDER in .env only.
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import AsyncIterator, Optional


@dataclass
class LLMMessage:
    role: str  # system | user | assistant | tool
    content: str


@dataclass
class LLMResponse:
    content: str
    model: str
    tokens_used: int = 0
    finish_reason: str = "stop"


class BaseLLM(ABC):
    """Abstract base class that all LLM adapters must implement."""

    def __init__(self, model: str, temperature: float = 0.1, max_tokens: int = 2048):
        self.model = model
        self.temperature = temperature
        self.max_tokens = max_tokens

    @abstractmethod
    async def complete(self, messages: list[LLMMessage]) -> LLMResponse:
        """Non-streaming completion. Returns full response."""
        ...

    @abstractmethod
    async def stream(self, messages: list[LLMMessage]) -> AsyncIterator[str]:
        """Streaming completion. Yields text chunks as they arrive."""
        ...

    @abstractmethod
    async def complete_with_tools(
        self,
        messages: list[LLMMessage],
        tools: list[dict],
    ) -> dict:
        """
        Tool-calling completion. Returns raw response dict with:
        {"content": str, "tool_calls": [...], "finish_reason": str}
        """
        ...

    def _to_dict_messages(self, messages: list[LLMMessage]) -> list[dict]:
        """Convert LLMMessage objects to provider-agnostic dict format."""
        return [{"role": m.role, "content": m.content} for m in messages]
