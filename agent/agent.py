import asyncio
import json
import logging
import os
import aiohttp
from dotenv import load_dotenv

# Load agent .env, then fall back to backend .env for shared keys
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), '.env'))
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), '..', 'backend', '.env'))

from livekit import agents
from livekit.agents import AgentSession, Agent, RoomInputOptions
from livekit.plugins import openai as lk_openai

logger = logging.getLogger("ai-agent")
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

# ─── Config ────────────────────────────────────────────────────────────────────
BACKEND_API_URL = os.getenv("BACKEND_API_URL", "http://localhost:5000")
BACKEND_API_SECRET = os.getenv("BACKEND_API_SECRET", "")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o")
TTS_VOICE = os.getenv("OPENAI_TTS_VOICE", "alloy")


# ─── Backend helpers ───────────────────────────────────────────────────────────

async def save_transcript(call_id: str, speaker: str, text: str):
    if not call_id or not text.strip():
        return
    try:
        async with aiohttp.ClientSession() as http:
            await http.post(
                f"{BACKEND_API_URL}/api/webhooks/ai/transcript",
                json={"callId": call_id, "speaker": speaker, "text": text},
                headers={
                    "x-agent-secret": BACKEND_API_SECRET,
                    "Content-Type": "application/json",
                },
                timeout=aiohttp.ClientTimeout(total=5),
            )
    except Exception as e:
        logger.warning(f"Failed to save transcript: {e}")


async def save_outcome(call_id: str, outcome: str, notes: str = ""):
    if not call_id:
        return
    try:
        async with aiohttp.ClientSession() as http:
            await http.post(
                f"{BACKEND_API_URL}/api/webhooks/ai/outcome",
                json={"callId": call_id, "outcome": outcome, "notes": notes},
                headers={
                    "x-agent-secret": BACKEND_API_SECRET,
                    "Content-Type": "application/json",
                },
                timeout=aiohttp.ClientTimeout(total=5),
            )
    except Exception as e:
        logger.warning(f"Failed to save outcome: {e}")


# ─── Prompt builder ────────────────────────────────────────────────────────────

def build_system_prompt(meta: dict) -> str:
    agent_prompt = meta.get("agentPrompt", "")
    campaign_name = meta.get("campaignName", "")
    objective = meta.get("objective", "")
    contact_name = meta.get("contactName", "the customer")
    call_script = meta.get("callScript", "")
    ai_disclosure = meta.get("aiDisclosureEnabled", True)

    disclosure = (
        "You are an AI voice assistant. If asked directly whether you are a human or AI, "
        "you must truthfully say you are an AI assistant."
        if ai_disclosure else ""
    )

    parts = [
        agent_prompt or "You are a helpful, friendly AI voice assistant. Engage naturally in conversation.",
        disclosure,
        f"Campaign: {campaign_name}" if campaign_name else "",
        f"Objective: {objective}" if objective else "",
        f"Customer Name: {contact_name}",
        call_script if call_script else "",
        (
            "VOICE CONVERSATION RULES:\n"
            "- ALWAYS reply when the user speaks — never stay silent.\n"
            "- Keep responses SHORT: 1 to 3 sentences only.\n"
            "- Speak naturally like a human phone call.\n"
            "- Be warm, friendly, and professional.\n"
            "- Do not read out lists or bullet points — just speak naturally.\n"
            "- Never invent facts you don't know.\n"
            "- If the user wants to end the call, say a polite goodbye."
        ),
    ]

    return "\n\n".join(p.strip() for p in parts if p.strip())


# ─── Agent class ───────────────────────────────────────────────────────────────

class AIVoiceAgent(Agent):
    """
    LiveKit AI Voice Agent — Standard Pipeline (STT + LLM + TTS).

    Uses:
    - STT: OpenAI gpt-4o-mini-transcribe (streaming with server-side turn detection)
    - LLM: GPT-4o chat completions
    - TTS: OpenAI TTS (alloy voice)

    Works with any standard OpenAI API key.
    Does NOT require the Realtime API tier or silero/onnxruntime.
    """

    def __init__(self, system_prompt: str, opening_msg: str, call_id: str):
        super().__init__(instructions=system_prompt)
        self._opening_msg = opening_msg
        self._call_id = call_id
        logger.info(f"AIVoiceAgent created — call_id={call_id}")

    async def on_enter(self):
        """
        Automatically called when this agent enters the session.
        MUST await self.session.say() to produce audio output.
        """
        logger.info(f"on_enter — speaking opening: '{self._opening_msg[:80]}'")
        await self.session.say(self._opening_msg, allow_interruptions=True)
        logger.info("Opening message sent to TTS")


# ─── Entrypoint ────────────────────────────────────────────────────────────────

async def entrypoint(ctx: agents.JobContext):
    logger.info(f"=== Agent job received — room: {ctx.room.name} ===")

    # Parse room metadata (set by the backend call worker)
    meta = {}
    try:
        if ctx.room.metadata:
            meta = json.loads(ctx.room.metadata)
            logger.info(f"Metadata: callId={meta.get('callId')}, contact={meta.get('contactName')}")
    except Exception as e:
        logger.warning(f"Failed to parse room metadata: {e}")

    call_id = meta.get("callId", "")
    contact_name = meta.get("contactName", "there")
    opening_msg = meta.get(
        "openingMessage",
        f"Hello! I'm an AI assistant calling on behalf of your team. Am I speaking with {contact_name}?"
    )

    system_prompt = build_system_prompt(meta)
    logger.info(f"System prompt ready ({len(system_prompt)} chars)")

    # Connect to the LiveKit room
    await ctx.connect()
    logger.info("Connected to room. Waiting for participant...")
    await ctx.wait_for_participant()
    logger.info("Participant joined. Building session...")

    # ── STT: use OpenAI streaming transcription with server-side VAD ─────────
    # `use_realtime=True` uses OpenAI's streaming transcription API which has
    # built-in server-side voice activity detection. This works with a standard
    # OpenAI API key (no special Realtime API tier needed) and does NOT require
    # silero/onnxruntime.
    stt = lk_openai.STT(
        api_key=OPENAI_API_KEY,
        model="gpt-4o-mini-transcribe",   # streaming transcription model
        language="en",
        use_realtime=True,                # enables server-side VAD and streaming
    )

    llm = lk_openai.LLM(
        api_key=OPENAI_API_KEY,
        model=OPENAI_MODEL,
    )

    tts = lk_openai.TTS(
        api_key=OPENAI_API_KEY,
        voice=TTS_VOICE,
    )

    session = AgentSession(
        stt=stt,
        llm=llm,
        tts=tts,
        # min_endpointing_delay: seconds of silence before treating as end of utterance
        min_endpointing_delay=0.5,
        # Allow user to interrupt the agent's speech
        allow_interruptions=True,
    )

    # ── Transcript logging ────────────────────────────────────────────────────
    @session.on("conversation_item_added")
    def on_item(event):
        item = event.item
        if not hasattr(item, "role"):
            return

        text = ""
        for attr in ("text_content", "content", "text"):
            val = getattr(item, attr, None)
            if val:
                if isinstance(val, str):
                    text = val.strip()
                elif isinstance(val, list):
                    text = " ".join(
                        c if isinstance(c, str) else getattr(c, "text", "") or ""
                        for c in val
                    ).strip()
                if text:
                    break

        if not text:
            return

        speaker = "AI" if item.role == "assistant" else "CUSTOMER"
        logger.info(f"  [{speaker}] {text[:150]}")

        if call_id:
            asyncio.ensure_future(save_transcript(call_id, speaker, text))

    # ── Start session ──────────────────────────────────────────────────────────
    logger.info("Starting AgentSession...")
    await session.start(
        room=ctx.room,
        agent=AIVoiceAgent(
            system_prompt=system_prompt,
            opening_msg=opening_msg,
            call_id=call_id,
        ),
        room_input_options=RoomInputOptions(),
    )
    logger.info(f"✅ Session started — room={ctx.room.name}, call_id={call_id}")


# ─── CLI entry ─────────────────────────────────────────────────────────────────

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
