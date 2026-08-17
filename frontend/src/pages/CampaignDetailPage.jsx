import React, { useEffect, useState } from 'react';
import {
  Box, Grid, Paper, Typography, Button, LinearProgress, Chip, Divider,
  Tab, Tabs, CircularProgress, Alert,
} from '@mui/material';
import { PlayArrow, Pause, Stop, ArrowBack, Phone, CheckCircle, Cancel, AccessTime } from '@mui/icons-material';
import { useParams, useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import {
  useGetCampaignQuery, useGetCampaignStatsQuery,
  useStartCampaignMutation, usePauseCampaignMutation,
  useResumeCampaignMutation, useStopCampaignMutation,
} from '../store/api/campaignApi';
import { useGetCallsQuery } from '../store/api/callApi';
import { useSocket } from '../hooks/useSocket';
import { StatusChip, StatCard, ConfirmDialog } from '../components/common';
import { formatDate, formatDuration } from '../utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function CampaignDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [tab, setTab] = useState(0);
  const [confirm, setConfirm] = useState(null);
  const [liveStats, setLiveStats] = useState(null);

  const { data: campaignData, isLoading, refetch } = useGetCampaignQuery(id);
  const { data: statsData } = useGetCampaignStatsQuery(id);
  const { data: callsData, refetch: refetchCalls } = useGetCallsQuery({ campaignId: id, limit: 20 });
  const [startCampaign, { isLoading: starting }] = useStartCampaignMutation();
  const [pauseCampaign, { isLoading: pausing }] = usePauseCampaignMutation();
  const [resumeCampaign, { isLoading: resuming }] = useResumeCampaignMutation();
  const [stopCampaign, { isLoading: stopping }] = useStopCampaignMutation();

  const { joinCampaign, leaveCampaign, onCampaignStats, onCallUpdate } = useSocket();

  useEffect(() => {
    joinCampaign(id);
    const unsub1 = onCampaignStats((stats) => { setLiveStats(stats); refetch(); });
    const unsub2 = onCallUpdate(() => { refetch(); refetchCalls(); });
    return () => { leaveCampaign(id); unsub1?.(); unsub2?.(); };
  }, [id]);

  const campaign = liveStats || campaignData?.data;
  const calls = callsData?.data?.data || [];
  const callStats = statsData?.data?.callStats || [];

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}><CircularProgress /></Box>;
  if (!campaign) return <Alert severity="error">Campaign not found</Alert>;

  const progress = campaign.totalContacts > 0
    ? ((campaign.completedContacts + campaign.failedContacts + campaign.noAnswerContacts + campaign.busyContacts) / campaign.totalContacts) * 100
    : 0;

  const handleAction = async (action) => {
    try {
      const actions = { start: startCampaign, pause: pauseCampaign, resume: resumeCampaign, stop: stopCampaign };
      await actions[action](id).unwrap();
      enqueueSnackbar(`Campaign ${action}ed`, { variant: 'success' });
      setConfirm(null);
      refetch();
    } catch (err) {
      enqueueSnackbar(err?.data?.message || `Failed to ${action}`, { variant: 'error' });
    }
  };

  const chartData = callStats.map((s) => ({ status: s._id, count: s.count }));

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
        <Button startIcon={<ArrowBack />} onClick={() => navigate('/campaigns')} variant="outlined" size="small">Back</Button>
        <Box sx={{ flexGrow: 1 }}>
          <Typography variant="h5" fontWeight={700}>{campaign.name}</Typography>
          {campaign.description && <Typography color="text.secondary" variant="body2">{campaign.description}</Typography>}
        </Box>
        <StatusChip status={campaign.status} size="medium" />
        <Box sx={{ display: 'flex', gap: 1 }}>
          {['DRAFT', 'READY', 'STOPPED'].includes(campaign.status) && (
            <Button variant="contained" color="success" startIcon={<PlayArrow />} onClick={() => setConfirm('start')} disabled={starting}>
              Start
            </Button>
          )}
          {campaign.status === 'RUNNING' && (
            <Button variant="outlined" color="warning" startIcon={<Pause />} onClick={() => handleAction('pause')} disabled={pausing}>
              Pause
            </Button>
          )}
          {campaign.status === 'PAUSED' && (
            <Button variant="contained" color="success" startIcon={<PlayArrow />} onClick={() => handleAction('resume')} disabled={resuming}>
              Resume
            </Button>
          )}
          {['RUNNING', 'PAUSED'].includes(campaign.status) && (
            <Button variant="outlined" color="error" startIcon={<Stop />} onClick={() => setConfirm('stop')} disabled={stopping}>
              Stop
            </Button>
          )}
        </Box>
      </Box>

      {/* Progress */}
      <Paper sx={{ p: 3, mb: 3, borderRadius: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
          <Typography fontWeight={600}>Campaign Progress</Typography>
          <Typography variant="body2" color="text.secondary">{Math.round(progress)}%</Typography>
        </Box>
        <LinearProgress variant="determinate" value={progress} sx={{ height: 10, borderRadius: 5, mb: 2 }} />
        <Grid container spacing={2}>
          {[
            { label: 'Total', value: campaign.totalContacts, color: 'text.primary' },
            { label: 'Pending', value: campaign.pendingContacts, color: 'text.secondary' },
            { label: 'Calling', value: campaign.callingContacts, color: 'warning.main' },
            { label: 'Completed', value: campaign.completedContacts, color: 'success.main' },
            { label: 'Failed', value: campaign.failedContacts, color: 'error.main' },
            { label: 'No Answer', value: campaign.noAnswerContacts, color: 'warning.main' },
            { label: 'Busy', value: campaign.busyContacts, color: 'info.main' },
            { label: 'Interested', value: campaign.interestedContacts, color: 'secondary.main' },
          ].map(({ label, value, color }) => (
            <Grid item xs={6} sm={3} key={label}>
              <Box sx={{ textAlign: 'center' }}>
                <Typography variant="h5" fontWeight={700} color={color}>{value || 0}</Typography>
                <Typography variant="caption" color="text.secondary">{label}</Typography>
              </Box>
            </Grid>
          ))}
        </Grid>
      </Paper>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Overview" />
        <Tab label="Recent Calls" />
        <Tab label="Configuration" />
      </Tabs>

      {tab === 0 && (
        <Grid container spacing={2.5}>
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 3, borderRadius: 2 }}>
              <Typography variant="h6" fontWeight={600} gutterBottom>Call Status Distribution</Typography>
              {chartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>No call data yet</Box>
              )}
            </Paper>
          </Grid>
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 3, borderRadius: 2 }}>
              <Typography variant="h6" fontWeight={600} gutterBottom>Campaign Info</Typography>
              {[
                { label: 'Status', value: <StatusChip status={campaign.status} /> },
                { label: 'Started', value: formatDate(campaign.startedAt) },
                { label: 'Completed', value: formatDate(campaign.completedAt) },
                { label: 'Max Retries', value: campaign.maxRetries },
                { label: 'Concurrency', value: campaign.concurrency },
                { label: 'Country Code', value: campaign.countryCode },
                { label: 'Record Calls', value: campaign.recordCalls ? 'Yes' : 'No' },
                { label: 'AI Disclosure', value: campaign.aiDisclosureEnabled ? 'Enabled' : 'Disabled' },
              ].map(({ label, value }) => (
                <Box key={label} sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: '1px solid', borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
                  <Typography variant="body2" color="text.secondary">{label}</Typography>
                  <Typography variant="body2" fontWeight={500}>{value}</Typography>
                </Box>
              ))}
            </Paper>
          </Grid>
        </Grid>
      )}

      {tab === 1 && (
        <Paper sx={{ borderRadius: 2 }}>
          <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
            <Typography fontWeight={600}>Recent Calls</Typography>
          </Box>
          {calls.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>No calls yet</Box>
          ) : (
            calls.map((call) => (
              <Box
                key={call._id}
                sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider', cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' }, '&:last-child': { borderBottom: 0 } }}
                onClick={() => navigate(`/calls/${call._id}`)}
              >
                <Box sx={{ flexGrow: 1 }}>
                  <Typography variant="body2" fontWeight={600}>{call.contactId?.name || call.phoneNumber}</Typography>
                  <Typography variant="caption" color="text.secondary">{call.phoneNumber} · {formatDate(call.startedAt)}</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  {call.duration > 0 && <Typography variant="caption" color="text.secondary">{formatDuration(call.duration)}</Typography>}
                  <StatusChip status={call.status} />
                  {call.aiOutcome?.outcome && <Chip label={call.aiOutcome.outcome} size="small" variant="outlined" sx={{ fontSize: 11 }} />}
                </Box>
              </Box>
            ))
          )}
        </Paper>
      )}

      {tab === 2 && (
        <Paper sx={{ p: 3, borderRadius: 2 }}>
          <Typography variant="h6" fontWeight={600} gutterBottom>AI Agent Configuration</Typography>
          <Divider sx={{ mb: 2 }} />
          {[
            { label: 'Agent Name', value: campaign.agentName },
            { label: 'Objective', value: campaign.objective },
            { label: 'Opening Message', value: campaign.openingMessage },
            { label: 'Closing Message', value: campaign.closingMessage },
          ].map(({ label, value }) => value && (
            <Box key={label} sx={{ mb: 2 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>{label}</Typography>
              <Typography variant="body2" sx={{ mt: 0.5, p: 1.5, bgcolor: 'grey.50', borderRadius: 1 }}>{value}</Typography>
            </Box>
          ))}
          {campaign.agentPrompt && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>Agent Prompt</Typography>
              <Typography variant="body2" sx={{ mt: 0.5, p: 1.5, bgcolor: 'grey.50', borderRadius: 1, whiteSpace: 'pre-wrap', fontFamily: 'monospace', fontSize: 12 }}>
                {campaign.agentPrompt}
              </Typography>
            </Box>
          )}
        </Paper>
      )}

      {confirm && (
        <ConfirmDialog
          open
          title={confirm === 'start' ? 'Start Campaign' : 'Stop Campaign'}
          message={confirm === 'start' ? `Start "${campaign.name}"? This will begin calling contacts.` : `Stop "${campaign.name}"? All pending calls will be cancelled.`}
          onConfirm={() => handleAction(confirm)}
          onCancel={() => setConfirm(null)}
          loading={starting || stopping}
          confirmColor={confirm === 'stop' ? 'error' : 'primary'}
        />
      )}
    </Box>
  );
}
