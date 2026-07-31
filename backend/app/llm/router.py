"""
LLM Router — instantiates the correct LLM adapter based on LLM_PROVIDER setting.
This is the single place that knows about all providers.

Usage:
    from app.llm.router import get_llm
    llm = get_llm()  # uses settings.llm_provider
    llm = get_llm("openai")  # override
"""
from functools import lru_cache
from typing import Literal, Optional

from app.llm.base import BaseLLM
from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)

Provider = Literal["groq", "openai", "gemini", "ollama"]


def get_llm(
    provider: Optional[Provider] = None,
    model: Optional[str] = None,
    temperature: Optional[float] = None,
    max_tokens: Optional[int] = None,
) -> BaseLLM:
    """
    Factory function that returns the appropriate LLM adapter.
    Provider defaults to settings.llm_provider.
    """
    provider = provider or settings.llm_provider

    if provider == "groq":
        from app.llm.groq_llm import GroqLLM
        return GroqLLM(model=model, temperature=temperature, max_tokens=max_tokens)

    elif provider == "openai":
        from app.llm.openai_llm import OpenAILLM
        return OpenAILLM(model=model, temperature=temperature, max_tokens=max_tokens)

    elif provider == "gemini":
        from app.llm.gemini_llm import GeminiLLM
        return GeminiLLM(model=model, temperature=temperature, max_tokens=max_tokens)

    elif provider == "ollama":
        from app.llm.ollama_llm import OllamaLLM
        return OllamaLLM(model=model, temperature=temperature, max_tokens=max_tokens)

    else:
        raise ValueError(f"Unknown LLM provider: {provider}. Choose: groq, openai, gemini, ollama")
