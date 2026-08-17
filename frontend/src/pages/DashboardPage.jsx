import React, { useEffect } from 'react';
import { Grid, Box, Typography, Paper, LinearProgress, Chip } from '@mui/material';
import { Campaign, Phone, Contacts, CheckCircle, Cancel, TrendingUp, SmartToy } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { useGetCampaignsQuery } from '../store/api/campaignApi';
import { useGetCallsQuery } from '../store/api/callApi';
import { useSocket } from '../hooks/useSocket';
import { StatCard, PageHeader } from '../components/common';
import { StatusChip } from '../components/common';
import { formatDate, formatDuration } from '../utils';

const OUTCOME_COLORS = ['#6366f1', '#10b981', '#ef4444', '#f59e0b', '#3b82f6', '#8b5cf6'];

export default function DashboardPage() {
  const navigate = useNavigate();
  const { data: campaignsData, isLoading: loadingCampaigns, refetch: refetchCampaigns } = useGetCampaignsQuery({ limit: 100 });
  const { data: callsData, isLoading: loadingCalls, refetch: refetchCalls } = useGetCallsQuery({ limit: 100 });
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket) return;
    const handler = () => { refetchCampaigns(); refetchCalls(); };
    socket.on('dashboard:update', handler);
    return () => socket.off('dashboard:update', handler);
  }, [socket, refetchCampaigns, refetchCalls]);

  const campaigns = campaignsData?.data?.data || [];
  const calls = callsData?.data?.data || [];

  const totalCampaigns = campaigns.length;
  const activeCampaigns = campaigns.filter((c) => c.status === 'RUNNING').length;
  const totalContacts = campaigns.reduce((s, c) => s + (c.totalContacts || 0), 0);
  const totalCalls = calls.length;
  const completedCalls = calls.filter((c) => c.status === 'COMPLETED').length;
  const failedCalls = calls.filter((c) => c.status === 'FAILED').length;

  // Outcome distribution
  const outcomeCounts = {};
  calls.forEach((c) => {
    const o = c.aiOutcome?.outcome;
    if (o) outcomeCounts[o] = (outcomeCounts[o] || 0) + 1;
  });
  const outcomeData = Object.entries(outcomeCounts).map(([name, value]) => ({ name, value }));

  // Calls over time (last 7 days)
  const callsByDay = {};
  const now = Date.now();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now - i * 86400000);
    const key = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    callsByDay[key] = 0;
  }
  calls.forEach((c) => {
    const d = new Date(c.createdAt);
    const key = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (key in callsByDay) callsByDay[key]++;
  });
  const callsOverTime = Object.entries(callsByDay).map(([date, count]) => ({ date, count }));

  const recentCampaigns = [...campaigns].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);

  return (
    <Box>
      <PageHeader
        title="Dashboard"
        subtitle="Overview of your AI calling platform"
      />

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Total Campaigns" value={totalCampaigns} icon={<Campaign />} color="primary.main" loading={loadingCampaigns} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Active Campaigns" value={activeCampaigns} icon={<TrendingUp />} color="success.main" loading={loadingCampaigns} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Total Contacts" value={totalContacts} icon={<Contacts />} color="info.main" loading={loadingCampaigns} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Total Calls" value={totalCalls} icon={<Phone />} color="warning.main" loading={loadingCalls} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Completed Calls" value={completedCalls} icon={<CheckCircle />} color="success.main" loading={loadingCalls} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Failed Calls" value={failedCalls} icon={<Cancel />} color="error.main" loading={loadingCalls} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Interested"
            value={outcomeCounts['INTERESTED'] || 0}
            icon={<SmartToy />}
            color="secondary.main"
            loading={loadingCalls}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Success Rate"
            value={totalCalls > 0 ? `${Math.round((completedCalls / totalCalls) * 100)}%` : '0%'}
            icon={<TrendingUp />}
            color="primary.main"
            loading={loadingCalls}
          />
        </Grid>
      </Grid>

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3, borderRadius: 2 }}>
            <Typography variant="h6" fontWeight={600} gutterBottom>Calls Over Time (Last 7 Days)</Typography>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={callsOverTime}>
                <defs>
                  <linearGradient id="callGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area type="monotone" dataKey="count" stroke="#6366f1" fill="url(#callGrad)" strokeWidth={2} name="Calls" />
              </AreaChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>
        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3, borderRadius: 2, height: '100%' }}>
            <Typography variant="h6" fontWeight={600} gutterBottom>Call Outcomes</Typography>
            {outcomeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={outcomeData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" nameKey="name">
                    {outcomeData.map((_, i) => <Cell key={i} fill={OUTCOME_COLORS[i % OUTCOME_COLORS.length]} />)}
                  </Pie>
                  <Tooltip />
                  <Legend iconSize={10} wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 220 }}>
                <Typography color="text.secondary" variant="body2">No outcome data yet</Typography>
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>

      <Paper sx={{ p: 3, borderRadius: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" fontWeight={600}>Recent Campaigns</Typography>
          <Typography
            variant="body2"
            color="primary.main"
            sx={{ cursor: 'pointer', fontWeight: 600 }}
            onClick={() => navigate('/campaigns')}
          >
            View All
          </Typography>
        </Box>
        {recentCampaigns.length === 0 ? (
          <Typography color="text.secondary" variant="body2" sx={{ py: 3, textAlign: 'center' }}>
            No campaigns yet. Create your first campaign to get started.
          </Typography>
        ) : (
          recentCampaigns.map((c) => (
            <Box
              key={c._id}
              sx={{ display: 'flex', alignItems: 'center', py: 1.5, borderBottom: '1px solid', borderColor: 'divider', cursor: 'pointer', '&:last-child': { borderBottom: 0 }, '&:hover': { bgcolor: 'action.hover' }, px: 1, borderRadius: 1 }}
              onClick={() => navigate(`/campaigns/${c._id}`)}
            >
              <Box sx={{ flexGrow: 1 }}>
                <Typography fontWeight={600} variant="body2">{c.name}</Typography>
                <Typography variant="caption" color="text.secondary">{formatDate(c.createdAt)}</Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ width: 120 }}>
                  <Typography variant="caption" color="text.secondary">
                    {c.completedContacts}/{c.totalContacts} completed
                  </Typography>
                  <LinearProgress
                    variant="determinate"
                    value={c.totalContacts > 0 ? (c.completedContacts / c.totalContacts) * 100 : 0}
                    sx={{ height: 4, borderRadius: 2, mt: 0.5 }}
                  />
                </Box>
                <StatusChip status={c.status} />
              </Box>
            </Box>
          ))
        )}
      </Paper>
    </Box>
  );
}
