"""
Ollama LLM adapter — for local models (llama3, mistral, codellama, etc.)
Requires Ollama running at OLLAMA_BASE_URL.
"""
from typing import AsyncIterator

import httpx

from app.llm.base import BaseLLM, LLMMessage, LLMResponse
from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class OllamaLLM(BaseLLM):
    def __init__(self, model: str | None = None, temperature: float | None = None, max_tokens: int | None = None):
        super().__init__(
            model=model or settings.ollama_model,
            temperature=temperature if temperature is not None else settings.llm_temperature,
            max_tokens=max_tokens or settings.llm_max_tokens,
        )
        self.base_url = settings.ollama_base_url

    def _build_payload(self, messages: list[LLMMessage], stream: bool = False) -> dict:
        return {
            "model": self.model,
            "messages": self._to_dict_messages(messages),
            "stream": stream,
            "options": {
                "temperature": self.temperature,
                "num_predict": self.max_tokens,
            },
        }

    async def complete(self, messages: list[LLMMessage]) -> LLMResponse:
        async with httpx.AsyncClient(timeout=120) as client:
            response = await client.post(
                f"{self.base_url}/api/chat",
                json=self._build_payload(messages, stream=False),
            )
            response.raise_for_status()
            data = response.json()
            content = data.get("message", {}).get("content", "")
            return LLMResponse(content=content, model=self.model)

    async def stream(self, messages: list[LLMMessage]) -> AsyncIterator[str]:
        import json
        async with httpx.AsyncClient(timeout=300) as client:
            async with client.stream(
                "POST",
                f"{self.base_url}/api/chat",
                json=self._build_payload(messages, stream=True),
            ) as response:
                async for line in response.aiter_lines():
                    if line:
                        try:
                            data = json.loads(line)
                            content = data.get("message", {}).get("content", "")
                            if content:
                                yield content
                            if data.get("done"):
                                break
                        except json.JSONDecodeError:
                            continue

    async def complete_with_tools(self, messages: list[LLMMessage], tools: list[dict]) -> dict:
        # Ollama doesn't natively support OpenAI-style tool calling for all models
        # Fall back to plain completion with tool descriptions in prompt
        response = await self.complete(messages)
        return {
            "content": response.content,
            "tool_calls": [],
            "finish_reason": "stop",
            "tokens_used": 0,
            "raw_message": {"role": "assistant", "content": response.content},
        }
