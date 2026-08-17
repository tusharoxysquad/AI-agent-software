import React, { useEffect, useState } from 'react';
import {
  Box, Paper, Typography, Button, Grid, Chip, Divider,
  CircularProgress, Alert, Avatar, LinearProgress,
} from '@mui/material';
import {
  ArrowBack, Phone, AccessTime, Person, CheckCircle,
  VolumeUp, RecordVoiceOver, SmartToy,
} from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';
import { useGetCallByIdQuery } from '../store/api/callApi';
import { useSocket } from '../hooks/useSocket';
import { StatusChip, PageHeader } from '../components/common';
import { formatDate, formatDuration, OUTCOME_COLORS } from '../utils';

function TranscriptView({ transcript }) {
  if (!transcript || transcript.length === 0) {
    return (
      <Box sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
        <RecordVoiceOver sx={{ fontSize: 48, mb: 1, opacity: 0.3 }} />
        <Typography>No transcript available</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, maxHeight: 500, overflowY: 'auto', pr: 1 }}>
      {transcript.map((msg, i) => {
        const isAI = msg.speaker === 'AI';
        return (
          <Box
            key={i}
            sx={{
              display: 'flex',
              gap: 1.5,
              flexDirection: isAI ? 'row' : 'row-reverse',
            }}
          >
            <Avatar
              sx={{
                width: 32,
                height: 32,
                bgcolor: isAI ? 'primary.main' : 'secondary.main',
                fontSize: 14,
                flexShrink: 0,
              }}
            >
              {isAI ? <SmartToy sx={{ fontSize: 16 }} /> : <Person sx={{ fontSize: 16 }} />}
            </Avatar>
            <Box
              sx={{
                maxWidth: '75%',
                p: 1.5,
                borderRadius: 2,
                bgcolor: isAI ? 'primary.50' : 'grey.100',
                border: '1px solid',
                borderColor: isAI ? 'primary.100' : 'grey.200',
              }}
            >
              <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block', fontWeight: 600 }}>
                {isAI ? '🤖 AI Agent' : '👤 Customer'} · {formatDate(msg.timestamp)}
              </Typography>
              <Typography variant="body2">{msg.text}</Typography>
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

function InfoRow({ label, value }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1.25, borderBottom: '1px solid', borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
      <Typography variant="body2" color="text.secondary" sx={{ minWidth: 140 }}>{label}</Typography>
      <Typography variant="body2" fontWeight={500} sx={{ textAlign: 'right' }}>{value || '—'}</Typography>
    </Box>
  );
}

export default function CallDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [liveTranscript, setLiveTranscript] = useState([]);
  const { data, isLoading, error, refetch } = useGetCallByIdQuery(id);
  const { onTranscript } = useSocket();

  useEffect(() => {
    const unsub = onTranscript(id, (msg) => {
      setLiveTranscript((prev) => [...prev, msg]);
      refetch();
    });
    return unsub;
  }, [id, onTranscript, refetch]);

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}><CircularProgress /></Box>;
  if (error) return <Alert severity="error">Call not found</Alert>;

  const call = data?.data;
  if (!call) return null;

  const transcript = [...(call.transcript || []), ...liveTranscript];
  const outcome = call.aiOutcome;
  const isLive = ['INITIATED', 'RINGING', 'CONNECTED', 'IN_PROGRESS'].includes(call.status);

  return (
    <Box>
      <PageHeader
        title="Call Details"
        action={
          <Button startIcon={<ArrowBack />} onClick={() => navigate(-1)} variant="outlined" size="small">
            Back
          </Button>
        }
      />

      {isLive && (
        <Alert severity="info" sx={{ mb: 2 }} icon={<Phone />}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <span>Call in progress...</span>
            <LinearProgress sx={{ width: 120, borderRadius: 1 }} />
          </Box>
        </Alert>
      )}

      <Grid container spacing={2.5}>
        {/* Left column — call info */}
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3, borderRadius: 2, mb: 2.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2.5 }}>
              <Avatar sx={{ bgcolor: 'primary.main', width: 48, height: 48 }}>
                <Phone />
              </Avatar>
              <Box>
                <Typography variant="h6" fontWeight={700}>
                  {call.contactId?.name || 'Unknown Contact'}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                  {call.phoneNumber}
                </Typography>
              </Box>
            </Box>

            <StatusChip status={call.status} size="medium" />

            {outcome?.outcome && (
              <Chip
                label={outcome.outcome.replace(/_/g, ' ')}
                size="small"
                sx={{
                  ml: 1,
                  fontWeight: 600,
                  bgcolor: `${OUTCOME_COLORS[outcome.outcome]}20`,
                  color: OUTCOME_COLORS[outcome.outcome],
                  border: `1px solid ${OUTCOME_COLORS[outcome.outcome]}40`,
                }}
              />
            )}

            <Divider sx={{ my: 2 }} />

            <InfoRow label="Campaign" value={call.campaignId?.name} />
            <InfoRow label="Attempt #" value={call.attemptNumber} />
            <InfoRow label="Provider" value={call.provider} />
            <InfoRow label="Started At" value={formatDate(call.startedAt)} />
            <InfoRow label="Answered At" value={formatDate(call.answeredAt)} />
            <InfoRow label="Ended At" value={formatDate(call.endedAt)} />
            <InfoRow
              label="Duration"
              value={call.duration > 0 ? formatDuration(call.duration) : isLive ? 'Live...' : '—'}
            />
          </Paper>

          {outcome && (
            <Paper sx={{ p: 3, borderRadius: 2, mb: 2.5 }}>
              <Typography variant="subtitle2" fontWeight={700} gutterBottom>AI Outcome</Typography>
              <Divider sx={{ mb: 2 }} />
              {outcome.outcome && <InfoRow label="Outcome" value={outcome.outcome} />}
              {outcome.customerSentiment && <InfoRow label="Sentiment" value={outcome.customerSentiment} />}
              {outcome.followUpRequired !== undefined && <InfoRow label="Follow-up" value={outcome.followUpRequired ? 'Yes' : 'No'} />}
              {outcome.nextAction && <InfoRow label="Next Action" value={outcome.nextAction} />}
              {outcome.notes && (
                <Box sx={{ mt: 1.5 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>Notes</Typography>
                  <Typography variant="body2" sx={{ mt: 0.5, p: 1.5, bgcolor: 'grey.50', borderRadius: 1 }}>
                    {outcome.notes}
                  </Typography>
                </Box>
              )}
            </Paper>
          )}

          {call.summary && (
            <Paper sx={{ p: 3, borderRadius: 2 }}>
              <Typography variant="subtitle2" fontWeight={700} gutterBottom>AI Summary</Typography>
              <Divider sx={{ mb: 1.5 }} />
              <Typography variant="body2" color="text.secondary">{call.summary}</Typography>
            </Paper>
          )}
        </Grid>

        {/* Right column — transcript + recording */}
        <Grid item xs={12} md={8}>
          {call.recordingUrl && (
            <Paper sx={{ p: 3, borderRadius: 2, mb: 2.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                <VolumeUp color="primary" />
                <Typography variant="subtitle2" fontWeight={700}>Recording</Typography>
              </Box>
              <audio
                controls
                style={{ width: '100%', borderRadius: 8 }}
                src={call.recordingUrl}
              >
                Your browser does not support audio playback.
              </audio>
            </Paper>
          )}

          <Paper sx={{ p: 3, borderRadius: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2.5 }}>
              <RecordVoiceOver color="primary" />
              <Typography variant="subtitle2" fontWeight={700}>
                Transcript
                {transcript.length > 0 && (
                  <Chip label={`${transcript.length} messages`} size="small" sx={{ ml: 1, fontSize: 11 }} />
                )}
              </Typography>
            </Box>
            <Divider sx={{ mb: 2 }} />
            <TranscriptView transcript={transcript} />
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}
