"""
Agent runner — ReAct-style tool-calling loop.
The LLM decides which tools to call, we execute them, feed results back, repeat.
"""
from typing import AsyncIterator, Optional

from app.agents.tools import TOOL_SCHEMAS, ToolExecutor
from app.llm.base import LLMMessage
from app.llm.router import get_llm
from app.prompts.templates import AGENT_SYSTEM
from app.core.logging import get_logger

logger = get_logger(__name__)


class AgentRunner:
    """
    Minimal ReAct agent that:
    1. Sends user query + tools to LLM
    2. Executes any tool calls
    3. Feeds results back to LLM
    4. Repeats until LLM produces a final answer (no more tool calls)
    5. Returns final answer + trace
    """

    def __init__(
        self,
        user_id: str,
        max_steps: int = 5,
        allowed_tools: Optional[list[str]] = None,
    ):
        self.user_id = user_id
        self.max_steps = max_steps
        self.executor = ToolExecutor(user_id=user_id)
        self.llm = get_llm()

        # Filter tools if restricted
        self.tools = TOOL_SCHEMAS
        if allowed_tools:
            self.tools = [t for t in TOOL_SCHEMAS if t["function"]["name"] in allowed_tools]

    async def run(self, user_query: str) -> dict:
        """
        Run the agent loop. Returns:
        {"answer": str, "trace": list[dict], "tools_used": list[str], "tokens_used": int}
        """
        messages: list[LLMMessage] = [
            LLMMessage(role="system", content=AGENT_SYSTEM),
            LLMMessage(role="user", content=user_query),
        ]
        # Raw messages for multi-turn (includes tool results, tool calls)
        raw_messages: list[dict] = [
            {"role": "system", "content": AGENT_SYSTEM},
            {"role": "user", "content": user_query},
        ]

        trace = []
        tools_used = []
        total_tokens = 0

        for step in range(self.max_steps):
            logger.info(f"Agent step {step + 1}/{self.max_steps} for user={self.user_id}")

            # Convert raw_messages to LLMMessages for the call
            llm_messages = [LLMMessage(role=m["role"], content=m.get("content", "")) for m in raw_messages if m.get("content")]

            result = await self.llm.complete_with_tools(llm_messages, self.tools)
            total_tokens += result.get("tokens_used", 0)

            # No tool calls → final answer
            if not result.get("tool_calls"):
                answer = result.get("content", "").strip()
                if not answer:
                    answer = "I was unable to generate a response. Please try rephrasing your question."
                return {
                    "answer": answer,
                    "trace": trace,
                    "tools_used": list(set(tools_used)),
                    "tokens_used": total_tokens,
                }

            # Append assistant message with tool calls
            raw_messages.append(result.get("raw_message", {"role": "assistant", "content": result.get("content", "")}))

            # Execute each tool call
            for tc in result["tool_calls"]:
                tool_name = tc["name"]
                tool_args = tc.get("args", {})
                tool_id = tc.get("id", f"call_{step}_{tool_name}")

                logger.info(f"Calling tool: {tool_name}({tool_args})")
                tool_result = await self.executor.execute(tool_name, tool_args)

                trace.append({
                    "step": step + 1,
                    "tool": tool_name,
                    "args": tool_args,
                    "result": tool_result[:500] + "..." if len(tool_result) > 500 else tool_result,
                })
                tools_used.append(tool_name)

                # Feed tool result back
                raw_messages.append({
                    "role": "tool",
                    "tool_call_id": tool_id,
                    "name": tool_name,
                    "content": tool_result,
                })

        # Reached max steps — ask for final answer
        raw_messages.append({
            "role": "user",
            "content": "Based on all the information gathered, please provide your final answer.",
        })
        llm_messages = [LLMMessage(role=m["role"], content=m.get("content", "")) for m in raw_messages if m.get("content")]
        final = await self.llm.complete(llm_messages)
        total_tokens += final.tokens_used

        return {
            "answer": final.content.strip(),
            "trace": trace,
            "tools_used": list(set(tools_used)),
            "tokens_used": total_tokens,
        }

    async def stream_run(self, user_query: str) -> AsyncIterator[str]:
        """
        Streaming version: yields tool execution events + final streamed answer.
        Yields SSE-formatted JSON strings.
        """
        import json

        messages = [
            LLMMessage(role="system", content=AGENT_SYSTEM),
            LLMMessage(role="user", content=user_query),
        ]

        # First do the tool-calling phase (non-streaming)
        result = await self.run(user_query)

        # Yield trace events
        for step in result["trace"]:
            yield f"data: {json.dumps({'type': 'tool_call', 'data': step})}\n\n"

        # Stream the final answer
        final_messages = messages + [LLMMessage(role="assistant", content=result["answer"])]
        yield f"data: {json.dumps({'type': 'answer_start'})}\n\n"

        # Stream the already-computed answer word by word (simulated for now)
        words = result["answer"].split()
        for i, word in enumerate(words):
            chunk = word + (" " if i < len(words) - 1 else "")
            yield f"data: {json.dumps({'type': 'answer_chunk', 'data': chunk})}\n\n"

        yield f"data: {json.dumps({'type': 'done', 'tools_used': result['tools_used'], 'tokens_used': result['tokens_used']})}\n\n"
