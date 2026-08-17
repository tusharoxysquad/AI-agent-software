import React, { useState, useEffect, useRef } from 'react';
import {
  Box, Paper, Typography, Button, Alert, CircularProgress,
  Chip, Avatar, Divider, TextField, Grid,
} from '@mui/material';
import {
  Mic, MicOff, CallEnd, SmartToy, Person, FiberManualRecord,
} from '@mui/icons-material';
import { useLazyGetAgentTestTokenQuery, useGetAgentStatusQuery } from '../store/api/agentApi';
import { PageHeader } from '../components/common';
import { formatDate } from '../utils';

/**
 * AgentTestPage — Browser-based LiveKit voice testing.
 *
 * Requirements: LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET must be configured.
 * The AI agent service must be running and connected to the same LiveKit server.
 *
 * In CALL_MODE=browser, this page lets you speak with the AI agent without
 * making real PSTN calls. Uses LiveKit Web SDK for audio.
 */
export default function AgentTestPage() {
  const [sessionActive, setSessionActive] = useState(false);
  const [transcript, setTranscript] = useState([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState(null);
  const [room, setRoom] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [testPrompt, setTestPrompt] = useState(
    'You are an AI voice assistant testing mode. Greet the user warmly, the name of user is Tushar and ask how you can help them today. Also reply to him if he asks something.'
  );
  const [contactName, setContactName] = useState('Tushar');
  const transcriptEndRef = useRef(null);

  const { data: statusData } = useGetAgentStatusQuery();
  const [fetchToken, { isLoading: tokenLoading }] = useLazyGetAgentTestTokenQuery();

  const agentStatus = statusData?.data;

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  async function startSession() {
    setIsConnecting(true);
    setError(null);
    setTranscript([]);

    try {
      // Fetch LiveKit token from backend
      const res = await fetchToken({ agentPrompt: testPrompt, contactName });
      if (!res?.data?.data) {
        throw new Error(res?.error?.data?.message || 'Failed to get session token');
      }

      const { token, roomName, livekitUrl } = res.data.data;

      if (!livekitUrl) {
        throw new Error('LiveKit URL not configured. Set LIVEKIT_URL in your .env file.');
      }

      // Dynamically import LiveKit client to avoid SSR issues
      const { Room, RoomEvent, Track } = await import('livekit-client');

      const lkRoom = new Room({
        audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true },
        adaptiveStream: true,
        dynacast: true,
      });

      lkRoom.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === Track.Kind.Audio) {
          const el = track.attach();
          el.autoplay = true;
          document.body.appendChild(el);
        }
      });

      lkRoom.on(RoomEvent.DataReceived, (data) => {
        try {
          const msg = JSON.parse(new TextDecoder().decode(data));
          if (msg.type === 'transcript') {
            setTranscript((prev) => [...prev, {
              speaker: msg.speaker || 'AI',
              text: msg.text,
              timestamp: new Date().toISOString(),
            }]);
          }
        } catch {}
      });

      lkRoom.on(RoomEvent.Disconnected, () => {
        setSessionActive(false);
        setRoom(null);
        addSystemMessage('Session ended');
      });

      await lkRoom.connect(livekitUrl, token);
      await lkRoom.localParticipant.enableCameraAndMicrophone();

      setRoom(lkRoom);
      setSessionActive(true);
      addSystemMessage(`Connected to room: ${roomName}`);
      addSystemMessage('AI Agent should join shortly. Speak after the agent greets you.');

    } catch (err) {
      setError(err.message || 'Failed to start session');
    } finally {
      setIsConnecting(false);
    }
  }

  async function endSession() {
    if (room) {
      await room.disconnect();
    }
    setSessionActive(false);
    setRoom(null);
    addSystemMessage('Session disconnected by user');
  }

  async function toggleMute() {
    if (!room) return;
    if (isMuted) {
      await room.localParticipant.setMicrophoneEnabled(true);
      setIsMuted(false);
    } else {
      await room.localParticipant.setMicrophoneEnabled(false);
      setIsMuted(true);
    }
  }

  function addSystemMessage(text) {
    setTranscript((prev) => [...prev, { speaker: 'SYSTEM', text, timestamp: new Date().toISOString() }]);
  }

  return (
    <Box>
      <PageHeader
        title="Agent Test"
        subtitle="Test the AI voice agent in your browser without making real calls"
      />

      {/* Status bar */}
      {agentStatus && (
        <Paper sx={{ p: 2, mb: 3, borderRadius: 2 }}>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {[
              { label: 'AI Provider', value: agentStatus.provider },
              { label: 'Call Mode', value: agentStatus.callMode },
              { label: 'Telephony', value: agentStatus.telephonyProvider },
              { label: 'AI Status', value: agentStatus.ai },
            ].map(({ label, value }) => (
              <Box key={label} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <Typography variant="caption" color="text.secondary">{label}:</Typography>
                <Chip
                  label={value || '—'}
                  size="small"
                  color={value === 'ok' ? 'success' : 'default'}
                  variant="outlined"
                  sx={{ fontSize: 11, height: 22 }}
                />
              </Box>
            ))}
          </Box>
        </Paper>
      )}

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}

      <Grid container spacing={2.5}>
        {/* Controls */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3, borderRadius: 2, mb: 2.5 }}>
            <Typography variant="subtitle2" fontWeight={700} gutterBottom>Session Controls</Typography>
            <Divider sx={{ mb: 2 }} />

            {!sessionActive ? (
              <>
                <TextField
                  label="Contact Name"
                  fullWidth
                  size="small"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  sx={{ mb: 2 }}
                />
                <TextField
                  label="AI System Prompt (optional)"
                  multiline
                  rows={4}
                  fullWidth
                  size="small"
                  value={testPrompt}
                  onChange={(e) => setTestPrompt(e.target.value)}
                  sx={{ mb: 2 }}
                  helperText="This will be sent to the AI agent as metadata"
                />
                <Button
                  variant="contained"
                  color="success"
                  fullWidth
                  size="large"
                  startIcon={isConnecting ? <CircularProgress size={18} color="inherit" /> : <Mic />}
                  onClick={startSession}
                  disabled={isConnecting || tokenLoading}
                  sx={{ borderRadius: 2 }}
                >
                  {isConnecting ? 'Connecting...' : 'Start Voice Session'}
                </Button>
              </>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                  <FiberManualRecord sx={{ color: 'success.main', fontSize: 14, animation: 'pulse 1.5s infinite' }} />
                  <Typography variant="body2" color="success.main" fontWeight={600}>Session Active</Typography>
                </Box>
                <Button
                  variant={isMuted ? 'contained' : 'outlined'}
                  color={isMuted ? 'warning' : 'primary'}
                  fullWidth
                  startIcon={isMuted ? <MicOff /> : <Mic />}
                  onClick={toggleMute}
                  sx={{ borderRadius: 2 }}
                >
                  {isMuted ? 'Unmute' : 'Mute'}
                </Button>
                <Button
                  variant="contained"
                  color="error"
                  fullWidth
                  startIcon={<CallEnd />}
                  onClick={endSession}
                  sx={{ borderRadius: 2 }}
                >
                  End Session
                </Button>
              </Box>
            )}
          </Paper>

          <Paper sx={{ p: 3, borderRadius: 2 }}>
            <Typography variant="subtitle2" fontWeight={700} gutterBottom>How to Use</Typography>
            <Divider sx={{ mb: 2 }} />
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {[
                '1. Ensure the AI Agent service is running (npm run agent)',
                '2. Configure LIVEKIT_* environment variables',
                '3. Click "Start Voice Session"',
                '4. Wait for the AI agent to join the room',
                '5. Speak naturally — the agent will respond',
                '6. End the session when done',
              ].map((step) => (
                <Typography key={step} variant="body2" color="text.secondary">{step}</Typography>
              ))}
            </Box>
            <Alert severity="info" sx={{ mt: 2 }} icon={false}>
              <Typography variant="caption">
                Browser mode uses WebRTC — no PSTN calls are made. Requires microphone permission.
              </Typography>
            </Alert>
          </Paper>
        </Grid>

        {/* Live transcript */}
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3, borderRadius: 2, height: '100%', minHeight: 500 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
              <Typography variant="subtitle2" fontWeight={700}>Live Transcript</Typography>
              {sessionActive && (
                <Chip
                  icon={<FiberManualRecord sx={{ fontSize: '10px !important' }} />}
                  label="LIVE"
                  size="small"
                  color="success"
                  sx={{ fontSize: 11, height: 22 }}
                />
              )}
            </Box>
            <Divider sx={{ mb: 2 }} />

            {transcript.length === 0 ? (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 8, color: 'text.disabled' }}>
                <SmartToy sx={{ fontSize: 64, mb: 2, opacity: 0.4 }} />
                <Typography variant="body2">Start a session to see the live transcript here</Typography>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, maxHeight: 500, overflowY: 'auto', pr: 1 }}>
                {transcript.map((msg, i) => {
                  if (msg.speaker === 'SYSTEM') {
                    return (
                      <Box key={i} sx={{ textAlign: 'center' }}>
                        <Chip label={msg.text} size="small" variant="outlined" sx={{ fontSize: 11, color: 'text.secondary' }} />
                      </Box>
                    );
                  }
                  const isAI = msg.speaker === 'AI';
                  return (
                    <Box key={i} sx={{ display: 'flex', gap: 1.5, flexDirection: isAI ? 'row' : 'row-reverse' }}>
                      <Avatar sx={{ width: 32, height: 32, bgcolor: isAI ? 'primary.main' : 'secondary.main', flexShrink: 0 }}>
                        {isAI ? <SmartToy sx={{ fontSize: 16 }} /> : <Person sx={{ fontSize: 16 }} />}
                      </Avatar>
                      <Box sx={{ maxWidth: '75%', p: 1.5, borderRadius: 2, bgcolor: isAI ? 'primary.50' : 'grey.100', border: '1px solid', borderColor: isAI ? 'primary.100' : 'grey.200' }}>
                        <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block', fontWeight: 600 }}>
                          {isAI ? '🤖 AI Agent' : '👤 You'} · {formatDate(msg.timestamp)}
                        </Typography>
                        <Typography variant="body2">{msg.text}</Typography>
                      </Box>
                    </Box>
                  );
                })}
                <div ref={transcriptEndRef} />
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
