import asyncio
import json
import logging
import os
import aiohttp
from dotenv import load_dotenv

load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), '.env'))
# Also load backend .env for shared keys
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), '..', 'backend', '.env'))

from livekit import agents
from livekit.agents import AgentSession, Agent, RoomInputOptions
from livekit.plugins import openai

logger = logging.getLogger("ai-agent")
logging.basicConfig(level=logging.INFO)

BACKEND_API_URL = os.getenv("BACKEND_API_URL", "http://localhost:5001")
BACKEND_API_SECRET = os.getenv("BACKEND_API_SECRET", "")


async def save_transcript(call_id: str, speaker: str, text: str):
    if not call_id or not text:
        return
    try:
        async with aiohttp.ClientSession() as http:
            await http.post(
                f"{BACKEND_API_URL}/api/webhooks/ai/transcript",
                json={"callId": call_id, "speaker": speaker, "text": text},
                headers={"x-agent-secret": BACKEND_API_SECRET, "Content-Type": "application/json"},
            )
    except Exception as e:
        logger.warning(f"Failed to save transcript: {e}")


class AIVoiceAgent(Agent):
    def __init__(self, system_prompt: str, opening_msg: str, call_id: str):
        super().__init__(instructions=system_prompt)
        self._opening_msg = opening_msg
        self._call_id = call_id

    async def on_enter(self):
        await self.session.say(self._opening_msg, allow_interruptions=True)


async def entrypoint(ctx: agents.JobContext):
    logger.info(f"Agent joining room: {ctx.room.name}")

    # Parse room metadata set by the backend
    meta = {}
    try:
        if ctx.room.metadata:
            meta = json.loads(ctx.room.metadata)
    except Exception:
        pass

    call_id = meta.get("callId", "")
    contact_name = meta.get("contactName", "there")
    agent_prompt = meta.get("agentPrompt", "")
    campaign_name = meta.get("campaignName", "")
    objective = meta.get("objective", "")
    call_script = meta.get("callScript", "")
    ai_disclosure = meta.get("aiDisclosureEnabled", True)
    opening_msg = meta.get("openingMessage", f"Hello, am I speaking with {contact_name}?")

    disclosure = (
        "You are an AI voice assistant. If asked directly whether you are a human or AI, "
        "you must truthfully say you are an AI assistant."
        if ai_disclosure else ""
    )

    system_prompt = "\n\n".join(filter(None, [
        agent_prompt or "You are a helpful AI voice assistant.",
        disclosure,
        f"Campaign: {campaign_name}" if campaign_name else "",
        f"Objective: {objective}" if objective else "",
        f"Customer Name: {contact_name}",
        call_script,
        "\n".join([
            "IMPORTANT INSTRUCTIONS:",
            "- Keep responses SHORT and NATURAL for voice conversation (1-3 sentences max).",
            "- Be polite, professional, and conversational.",
            "- Do not invent information you don't have.",
            "- Never claim to be human.",
            "- Always respond to what the user says — continue the conversation naturally.",
        ]),
    ]))

    await ctx.connect()

    session = AgentSession(
        llm=openai.realtime.RealtimeModel(
            model=os.getenv("OPENAI_REALTIME_MODEL", "gpt-4o-realtime-preview"),
            voice="alloy",
        ),
    )

    # Wire up transcript saving
    @session.on("conversation_item_added")
    def on_item(event):
        item = event.item
        if not hasattr(item, "role") or not hasattr(item, "text_content"):
            return
        text = item.text_content or ""
        if not text:
            return
        speaker = "AI" if item.role == "assistant" else "CUSTOMER"
        logger.info(f"[{speaker}] {text}")
        asyncio.ensure_future(save_transcript(call_id, speaker, text))

    await session.start(
        room=ctx.room,
        agent=AIVoiceAgent(
            system_prompt=system_prompt,
            opening_msg=opening_msg,
            call_id=call_id,
        ),
        room_input_options=RoomInputOptions(),
    )

    logger.info(f"Agent session started for room: {ctx.room.name}")


if __name__ == "__main__":
    agents.cli.run_app(
        agents.WorkerOptions(
            entrypoint_fnc=entrypoint,
            agent_name="ai-voice-agent",
            api_key=os.getenv("LIVEKIT_API_KEY"),
            api_secret=os.getenv("LIVEKIT_API_SECRET"),
            ws_url=os.getenv("LIVEKIT_URL"),
        )
    )
