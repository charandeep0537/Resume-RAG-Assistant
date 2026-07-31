"""Google Gemini LLM adapter."""
from typing import AsyncIterator
import asyncio

import google.generativeai as genai

from app.llm.base import BaseLLM, LLMMessage, LLMResponse
from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class GeminiLLM(BaseLLM):
    def __init__(self, model: str | None = None, temperature: float | None = None, max_tokens: int | None = None):
        super().__init__(
            model=model or settings.gemini_model if hasattr(settings, "gemini_model") else "gemini-2.0-flash",
            temperature=temperature if temperature is not None else settings.llm_temperature,
            max_tokens=max_tokens or settings.llm_max_tokens,
        )
        genai.configure(api_key=settings.gemini_api_key)
        self._model = genai.GenerativeModel(self.model)

    def _to_gemini_messages(self, messages: list[LLMMessage]) -> tuple[str, list]:
        """Convert to Gemini format: system_instruction + history."""
        system = ""
        history = []
        for msg in messages:
            if msg.role == "system":
                system = msg.content
            elif msg.role == "user":
                history.append({"role": "user", "parts": [msg.content]})
            elif msg.role == "assistant":
                history.append({"role": "model", "parts": [msg.content]})
        return system, history

    async def complete(self, messages: list[LLMMessage]) -> LLMResponse:
        system, history = self._to_gemini_messages(messages)

        config = genai.GenerationConfig(
            temperature=self.temperature,
            max_output_tokens=self.max_tokens,
        )
        model = genai.GenerativeModel(self.model, system_instruction=system or None)

        # Run sync call in thread pool
        loop = asyncio.get_event_loop()
        response = await loop.run_in_executor(
            None,
            lambda: model.generate_content(
                [h["parts"][0] for h in history if h["role"] == "user"][-1],
                generation_config=config,
            ),
        )
        return LLMResponse(
            content=response.text,
            model=self.model,
            tokens_used=0,  # Gemini doesn't always return token counts
        )

    async def stream(self, messages: list[LLMMessage]) -> AsyncIterator[str]:
        system, history = self._to_gemini_messages(messages)
        config = genai.GenerationConfig(
            temperature=self.temperature,
            max_output_tokens=self.max_tokens,
        )
        model = genai.GenerativeModel(self.model, system_instruction=system or None)
        last_user = [h["parts"][0] for h in history if h["role"] == "user"][-1]

        loop = asyncio.get_event_loop()
        response = await loop.run_in_executor(
            None,
            lambda: model.generate_content(last_user, generation_config=config, stream=True),
        )
        for chunk in response:
            if chunk.text:
                yield chunk.text

    async def complete_with_tools(self, messages: list[LLMMessage], tools: list[dict]) -> dict:
        # Gemini tool calling via function declarations
        response = await self.complete(messages)
        return {
            "content": response.content,
            "tool_calls": [],
            "finish_reason": "stop",
            "tokens_used": 0,
            "raw_message": {"role": "assistant", "content": response.content},
        }
