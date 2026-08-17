import React from 'react';
import {
  Box, Grid, Paper, Typography, CircularProgress, Alert,
  MenuItem, Select, FormControl, InputLabel,
} from '@mui/material';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { PageHeader, StatCard } from '../components/common';
import { Phone, CheckCircle, Cancel, TrendingUp, AccessTime, Campaign } from '@mui/icons-material';
import { formatDuration, OUTCOME_COLORS } from '../utils';
import {
  useGetOverallStatsQuery,
  useGetCallsOverTimeQuery,
  useGetOutcomeDistributionQuery,
  useGetCampaignPerformanceQuery,
  useGetDurationStatsQuery,
} from '../store/api/analyticsApi';
import { useState } from 'react';

const PIE_COLORS = ['#6366f1', '#10b981', '#ef4444', '#f59e0b', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6'];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <Paper sx={{ p: 1.5, borderRadius: 1.5, boxShadow: 3 }}>
      {label && <Typography variant="caption" color="text.secondary" display="block">{label}</Typography>}
      {payload.map((p, i) => (
        <Typography key={i} variant="body2" sx={{ color: p.color || 'text.primary' }}>
          {p.name}: <strong>{p.value}</strong>
        </Typography>
      ))}
    </Paper>
  );
};

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);

  const { data: statsData, isLoading: loadingStats } = useGetOverallStatsQuery();
  const { data: timeData, isLoading: loadingTime } = useGetCallsOverTimeQuery({ days });
  const { data: outcomeData, isLoading: loadingOutcome } = useGetOutcomeDistributionQuery();
  const { data: campaignData, isLoading: loadingCampaign } = useGetCampaignPerformanceQuery();
  const { data: durationData, isLoading: loadingDuration } = useGetDurationStatsQuery();

  const callStats = statsData?.data?.callStats || [];
  const totalCalls = callStats.reduce((s, x) => s + x.count, 0);
  const completedCalls = callStats.find((x) => x._id === 'COMPLETED')?.count || 0;
  const failedCalls = callStats.find((x) => x._id === 'FAILED')?.count || 0;
  const successRate = totalCalls > 0 ? Math.round((completedCalls / totalCalls) * 100) : 0;

  const outcomes = (outcomeData?.data || []).map((x) => ({ name: x._id, value: x.count }));
  const callsOverTime = timeData?.data || [];
  const campaigns = campaignData?.data || [];
  const duration = durationData?.data || {};

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Analytics</Typography>
          <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>
            Platform-wide calling performance and insights
          </Typography>
        </Box>
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>Time Period</InputLabel>
          <Select value={days} label="Time Period" onChange={(e) => setDays(e.target.value)}>
            <MenuItem value={7}>Last 7 days</MenuItem>
            <MenuItem value={14}>Last 14 days</MenuItem>
            <MenuItem value={30}>Last 30 days</MenuItem>
            <MenuItem value={90}>Last 90 days</MenuItem>
          </Select>
        </FormControl>
      </Box>

      {/* Summary cards */}
      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Total Calls" value={totalCalls} icon={<Phone />} color="primary.main" loading={loadingStats} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Completed" value={completedCalls} icon={<CheckCircle />} color="success.main" loading={loadingStats} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Failed" value={failedCalls} icon={<Cancel />} color="error.main" loading={loadingStats} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Success Rate" value={`${successRate}%`} icon={<TrendingUp />} color="info.main" loading={loadingStats} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Avg. Duration"
            value={duration.avgDuration ? formatDuration(Math.round(duration.avgDuration)) : '—'}
            icon={<AccessTime />}
            color="warning.main"
            loading={loadingDuration}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Max Duration"
            value={duration.maxDuration ? formatDuration(duration.maxDuration) : '—'}
            icon={<AccessTime />}
            color="secondary.main"
            loading={loadingDuration}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard title="Total Campaigns" value={campaigns.length} icon={<Campaign />} color="primary.main" loading={loadingCampaign} />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Interested"
            value={outcomes.find((o) => o.name === 'INTERESTED')?.value || 0}
            icon={<TrendingUp />}
            color="success.main"
            loading={loadingOutcome}
          />
        </Grid>
      </Grid>

      {/* Calls over time */}
      <Paper sx={{ p: 3, borderRadius: 2, mb: 3 }}>
        <Typography variant="h6" fontWeight={600} gutterBottom>Calls Over Time</Typography>
        {loadingTime ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>
        ) : callsOverTime.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>No call data for this period</Box>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={callsOverTime}>
              <defs>
                <linearGradient id="totalGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="complGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="_id" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend />
              <Area type="monotone" dataKey="total" stroke="#6366f1" fill="url(#totalGrad)" strokeWidth={2} name="Total" />
              <Area type="monotone" dataKey="completed" stroke="#10b981" fill="url(#complGrad)" strokeWidth={2} name="Completed" />
              <Area type="monotone" dataKey="failed" stroke="#ef4444" fill="none" strokeWidth={1.5} strokeDasharray="4 2" name="Failed" />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </Paper>

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        {/* Outcome distribution */}
        <Grid item xs={12} md={5}>
          <Paper sx={{ p: 3, borderRadius: 2, height: '100%' }}>
            <Typography variant="h6" fontWeight={600} gutterBottom>Call Outcomes</Typography>
            {loadingOutcome ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
            ) : outcomes.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>No outcome data yet</Box>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={outcomes}
                    cx="50%"
                    cy="45%"
                    innerRadius={55}
                    outerRadius={95}
                    dataKey="value"
                    nameKey="name"
                    paddingAngle={3}
                  >
                    {outcomes.map((entry, i) => (
                      <Cell
                        key={i}
                        fill={OUTCOME_COLORS[entry.name] || PIE_COLORS[i % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip />} />
                  <Legend iconSize={10} wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </Paper>
        </Grid>

        {/* Campaign performance */}
        <Grid item xs={12} md={7}>
          <Paper sx={{ p: 3, borderRadius: 2, height: '100%' }}>
            <Typography variant="h6" fontWeight={600} gutterBottom>Campaign Performance</Typography>
            {loadingCampaign ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
            ) : campaigns.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>No campaign data yet</Box>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={campaigns} layout="vertical" margin={{ left: 20, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 11 }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />
                  <Bar dataKey="completed" fill="#10b981" radius={[0, 4, 4, 0]} name="Completed" />
                  <Bar dataKey="failed" fill="#ef4444" radius={[0, 4, 4, 0]} name="Failed" />
                  <Bar dataKey="interested" fill="#6366f1" radius={[0, 4, 4, 0]} name="Interested" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </Paper>
        </Grid>
      </Grid>

      {/* Call status breakdown */}
      <Paper sx={{ p: 3, borderRadius: 2 }}>
        <Typography variant="h6" fontWeight={600} gutterBottom>Call Status Breakdown</Typography>
        {loadingStats ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
        ) : callStats.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>No call status data yet</Box>
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={callStats}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="_id" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} name="Count" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Paper>
    </Box>
  );
}
