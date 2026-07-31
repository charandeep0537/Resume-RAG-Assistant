"""Agent API router — agentic tool-calling pipeline with SSE streaming."""
import json

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse

from app.agents.runner import AgentRunner
from app.db.models import User
from app.db.schemas import AgentRunRequest, AgentRunResponse
from app.middleware.auth import get_current_user

router = APIRouter(prefix="/agent", tags=["Agent"])


@router.post("/run", response_model=AgentRunResponse)
async def run_agent(
    body: AgentRunRequest,
    current_user: User = Depends(get_current_user),
):
    """
    Run the agentic pipeline. The LLM decides which tools to call
    (SearchResume, SearchProjects, GenerateInterviewQuestions, etc.)
    before producing a final answer.
    """
    runner = AgentRunner(
        user_id=current_user.id,
        max_steps=body.max_steps,
        allowed_tools=body.tools,
    )
    result = await runner.run(body.query)
    return AgentRunResponse(**result)


@router.post("/stream")
async def stream_agent(
    body: AgentRunRequest,
    current_user: User = Depends(get_current_user),
):
    """
    Streaming agent — yields SSE events:
    - tool_call: when a tool is being called
    - answer_chunk: token-by-token answer
    - done: final metadata
    """
    runner = AgentRunner(
        user_id=current_user.id,
        max_steps=body.max_steps,
        allowed_tools=body.tools,
    )
    return StreamingResponse(
        runner.stream_run(body.query),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )
