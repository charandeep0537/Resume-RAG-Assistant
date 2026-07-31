"""OpenAI LLM adapter (GPT-4o, GPT-4o-mini, etc.)."""
from typing import AsyncIterator

from openai import AsyncOpenAI

from app.llm.base import BaseLLM, LLMMessage, LLMResponse
from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class OpenAILLM(BaseLLM):
    def __init__(self, model: str | None = None, temperature: float | None = None, max_tokens: int | None = None):
        super().__init__(
            model=model or settings.openai_model if hasattr(settings, "openai_model") else "gpt-4o-mini",
            temperature=temperature if temperature is not None else settings.llm_temperature,
            max_tokens=max_tokens or settings.llm_max_tokens,
        )
        self._client = AsyncOpenAI(api_key=settings.openai_api_key)

    async def complete(self, messages: list[LLMMessage]) -> LLMResponse:
        response = await self._client.chat.completions.create(
            model=self.model,
            messages=self._to_dict_messages(messages),
            temperature=self.temperature,
            max_tokens=self.max_tokens,
        )
        choice = response.choices[0]
        return LLMResponse(
            content=choice.message.content or "",
            model=self.model,
            tokens_used=response.usage.total_tokens if response.usage else 0,
            finish_reason=choice.finish_reason or "stop",
        )

    async def stream(self, messages: list[LLMMessage]) -> AsyncIterator[str]:
        stream = await self._client.chat.completions.create(
            model=self.model,
            messages=self._to_dict_messages(messages),
            temperature=self.temperature,
            max_tokens=self.max_tokens,
            stream=True,
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta
            if delta.content:
                yield delta.content

    async def complete_with_tools(self, messages: list[LLMMessage], tools: list[dict]) -> dict:
        import json
        response = await self._client.chat.completions.create(
            model=self.model,
            messages=self._to_dict_messages(messages),
            tools=tools,
            tool_choice="auto",
            temperature=self.temperature,
            max_tokens=self.max_tokens,
        )
        choice = response.choices[0]
        msg = choice.message
        tool_calls = []
        if msg.tool_calls:
            for tc in msg.tool_calls:
                try:
                    args = json.loads(tc.function.arguments)
                except Exception:
                    args = {}
                tool_calls.append({"id": tc.id, "name": tc.function.name, "args": args})
        return {
            "content": msg.content or "",
            "tool_calls": tool_calls,
            "finish_reason": choice.finish_reason,
            "tokens_used": response.usage.total_tokens if response.usage else 0,
            "raw_message": msg.model_dump(exclude_none=True),
        }
