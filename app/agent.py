"""
A minimal agent: gives the LLM two tools (search the resume/project index,
and get today's date) and lets it decide when to call them before answering.
This is deliberately simple (no external agent framework) so every step is
easy to trace and explain -- but the same tool-calling pattern is what
LangChain/LangGraph/CrewAI automate under the hood.

Run a quick manual test:
    python -m app.agent "What projects has CharanDeep built involving NLP?"
"""
import os
import sys
import json
import datetime

from groq import Groq
from dotenv import load_dotenv

load_dotenv()

from app.rag import retrieve

GROQ_MODEL = "llama-3.3-70b-versatile"

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "search_projects",
            "description": "Search CharanDeep's resume and project descriptions for relevant information.",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string", "description": "What to search for"}},
                "required": ["query"],
            },
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_current_date",
            "description": "Get today's date. Useful for questions about deadlines or timelines.",
            "parameters": {"type": "object", "properties": {}},
        }
    },
]


def _run_tool(name: str, args: dict) -> str:
    if name == "search_projects":
        chunks = retrieve(args.get("query", ""), top_k=3)
        return "\n".join(f"[{c['source']}] {c['text']}" for c in chunks) or "No results found."
    if name == "get_current_date":
        return datetime.date.today().isoformat()
    return f"Unknown tool: {name}"


def run_agent(user_query: str, max_steps: int = 4) -> dict:
    """A small ReAct-style loop: the model decides whether to call a tool or
    answer directly. We cap steps to avoid infinite tool-calling loops."""
    api_key = os.environ.get("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY environment variable is not set.")
    
    client = Groq(api_key=api_key)

    messages = [
        {
            "role": "system", 
            "content": "You are an assistant that answers questions about CharanDeep Danthika's resume and projects. Use the search_projects tool to look up information before answering factual questions. Do not make up information."
        },
        {"role": "user", "content": user_query}
    ]
    trace = []

    for _ in range(max_steps):
        response = client.chat.completions.create(
            model=GROQ_MODEL,
            messages=messages,
            tools=TOOLS,
            tool_choice="auto"
        )
        
        response_message = response.choices[0].message
        
        if not response_message.tool_calls:
            return {"answer": response_message.content.strip() if response_message.content else "", "trace": trace}
        
        messages.append(response_message.model_dump(exclude_none=True))
        
        for tool_call in response_message.tool_calls:
            tool_name = tool_call.function.name
            try:
                tool_args = json.loads(tool_call.function.arguments)
            except Exception:
                tool_args = {}
                
            tool_result = _run_tool(tool_name, tool_args)
            trace.append({"tool": tool_name, "args": tool_args, "result": tool_result})
            
            messages.append({
                "role": "tool",
                "tool_call_id": tool_call.id,
                "name": tool_name,
                "content": str(tool_result)
            })

    return {"answer": "Reached max reasoning steps without a final answer.", "trace": trace}


if __name__ == "__main__":
    query = " ".join(sys.argv[1:]) or "What projects has CharanDeep built involving NLP?"
    result = run_agent(query)
    print(json.dumps(result, indent=2))
