import React, { useState } from 'react';
import {
  Box, Paper, Typography, TextField, Button, Grid, Divider,
  Switch, FormControlLabel, Alert, Chip, Tabs, Tab, Accordion,
  AccordionSummary, AccordionDetails, InputAdornment, IconButton,
} from '@mui/material';
import {
  SmartToy, Phone, Storage, AccessTime, Refresh, Visibility,
  VisibilityOff, ExpandMore, Info, CheckCircle, Warning,
} from '@mui/icons-material';
import { useGetAgentStatusQuery } from '../store/api/agentApi';
import { useGetHealthQuery } from '../store/api/callApi';
import { PageHeader } from '../components/common';

function SettingSection({ title, icon, children }) {
  return (
    <Accordion defaultExpanded sx={{ borderRadius: '10px !important', mb: 2, '&:before': { display: 'none' }, boxShadow: '0 1px 3px rgba(0,0,0,0.08)' }}>
      <AccordionSummary expandIcon={<ExpandMore />} sx={{ borderRadius: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box sx={{ color: 'primary.main' }}>{icon}</Box>
          <Typography fontWeight={700}>{title}</Typography>
        </Box>
      </AccordionSummary>
      <AccordionDetails sx={{ pt: 0, pb: 3, px: 3 }}>
        <Divider sx={{ mb: 3 }} />
        {children}
      </AccordionDetails>
    </Accordion>
  );
}

function EnvVarField({ label, envKey, description, type = 'text', isSecret = false }) {
  const [show, setShow] = useState(false);
  return (
    <Box sx={{ mb: 2.5 }}>
      <Typography variant="caption" fontWeight={600} color="text.secondary" display="block" sx={{ mb: 0.5 }}>
        {label}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box
          sx={{
            flex: 1, p: 1.25, borderRadius: 1.5, bgcolor: 'grey.50',
            border: '1px solid', borderColor: 'grey.200',
            fontFamily: 'monospace', fontSize: 13, color: 'text.primary',
            display: 'flex', alignItems: 'center', gap: 1,
          }}
        >
          <Box component="code" sx={{ color: 'primary.main', fontWeight: 700, flexShrink: 0 }}>
            {envKey}
          </Box>
          <Box sx={{ color: 'text.disabled' }}>= </Box>
          <Box sx={{ color: isSecret && !show ? 'transparent' : 'text.secondary', filter: isSecret && !show ? 'blur(6px)' : 'none' }}>
            {isSecret ? '(configured via .env file)' : '(configured via .env file)'}
          </Box>
        </Box>
        {isSecret && (
          <IconButton size="small" onClick={() => setShow((s) => !s)}>
            {show ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
          </IconButton>
        )}
      </Box>
      {description && (
        <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
          {description}
        </Typography>
      )}
    </Box>
  );
}

function StatusRow({ label, value, ok }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', py: 1, borderBottom: '1px solid', borderColor: 'divider', '&:last-child': { borderBottom: 0 } }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Chip
        icon={ok ? <CheckCircle sx={{ fontSize: '14px !important' }} /> : <Warning sx={{ fontSize: '14px !important' }} />}
        label={value || 'Unknown'}
        size="small"
        color={ok ? 'success' : 'warning'}
        variant="outlined"
        sx={{ fontSize: 12 }}
      />
    </Box>
  );
}

export default function SettingsPage() {
  const { data: agentStatus, refetch: refetchStatus } = useGetAgentStatusQuery();
  const { data: healthData, refetch: refetchHealth } = useGetHealthQuery(undefined, { skip: false });
  const status = agentStatus?.data || {};
  const health = healthData || {};

  return (
    <Box>
      <PageHeader
        title="Settings"
        subtitle="Platform configuration — all settings are managed via environment variables"
        action={
          <Button
            size="small"
            variant="outlined"
            startIcon={<Refresh />}
            onClick={() => { refetchStatus(); refetchHealth(); }}
          >
            Refresh Status
          </Button>
        }
      />

      <Alert severity="info" sx={{ mb: 3 }} icon={<Info />}>
        Settings are configured via environment variables in your <code>.env</code> files.
        Restart the services after changing any environment variable.
        Secrets are never exposed in the UI.
      </Alert>

      {/* System Health */}
      <SettingSection title="System Health" icon={<CheckCircle />}>
        <Grid container spacing={2}>
          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" fontWeight={600} gutterBottom>Service Status</Typography>
            <StatusRow label="Backend API" value="ok" ok={true} />
            <StatusRow label="MongoDB" value={health?.mongodb || '—'} ok={health?.mongodb === 'ok'} />
            <StatusRow label="Redis" value={health?.redis || '—'} ok={health?.redis === 'ok'} />
            <StatusRow label="LiveKit" value={health?.livekit || '—'} ok={health?.livekit === 'ok'} />
          </Grid>
          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2" fontWeight={600} gutterBottom>AI & Telephony</Typography>
            <StatusRow label="AI Provider" value={status.provider || '—'} ok={status.ai === 'ok'} />
            <StatusRow label="AI Status" value={status.ai || '—'} ok={status.ai === 'ok'} />
            <StatusRow label="Call Mode" value={status.callMode || '—'} ok={!!status.callMode} />
            <StatusRow label="Telephony Provider" value={status.telephonyProvider || '—'} ok={!!status.telephonyProvider} />
          </Grid>
        </Grid>
      </SettingSection>

      {/* AI Configuration */}
      <SettingSection title="AI Configuration" icon={<SmartToy />}>
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <EnvVarField
              label="AI Provider"
              envKey="AI_PROVIDER"
              description="Options: openai | local"
            />
            <EnvVarField
              label="OpenAI API Key"
              envKey="OPENAI_API_KEY"
              description="Your OpenAI API key (sk-...)"
              isSecret
            />
            <EnvVarField
              label="OpenAI Model"
              envKey="OPENAI_MODEL"
              description="e.g. gpt-4o, gpt-4-turbo (used for mock call simulation)"
            />
          </Grid>
          <Grid item xs={12} md={6}>
            <EnvVarField
              label="LiveKit URL"
              envKey="LIVEKIT_URL"
              description="wss://your-livekit-server.livekit.cloud"
            />
            <EnvVarField
              label="LiveKit API Key"
              envKey="LIVEKIT_API_KEY"
              isSecret
              description="Found in your LiveKit project settings"
            />
            <EnvVarField
              label="LiveKit API Secret"
              envKey="LIVEKIT_API_SECRET"
              isSecret
              description="Found in your LiveKit project settings"
            />
          </Grid>
        </Grid>
      </SettingSection>

      {/* Telephony Configuration */}
      <SettingSection title="Telephony Configuration" icon={<Phone />}>
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <EnvVarField
              label="Call Mode"
              envKey="CALL_MODE"
              description="Options: browser (WebRTC testing) | mock (automated test) | telephony (real PSTN)"
            />
            <EnvVarField
              label="Telephony Provider"
              envKey="TELEPHONY_PROVIDER"
              description="Options: livekit | twilio | plivo"
            />
            <EnvVarField
              label="From Number / Caller ID"
              envKey="TELEPHONY_FROM_NUMBER"
              description="Your outbound caller ID (e.g. +91XXXXXXXXXX)"
            />
          </Grid>
          <Grid item xs={12} md={6}>
            <EnvVarField
              label="SIP Trunk ID"
              envKey="TELEPHONY_SIP_TRUNK_ID"
              description="LiveKit SIP trunk ID (required for CALL_MODE=telephony)"
            />
            <EnvVarField
              label="Twilio Account SID"
              envKey="TWILIO_ACCOUNT_SID"
              isSecret
              description="Required when TELEPHONY_PROVIDER=twilio"
            />
            <EnvVarField
              label="Twilio Auth Token"
              envKey="TWILIO_AUTH_TOKEN"
              isSecret
              description="Required when TELEPHONY_PROVIDER=twilio"
            />
          </Grid>
        </Grid>

        <Alert severity="warning" sx={{ mt: 2 }}>
          <Typography variant="body2">
            <strong>Production PSTN calling</strong> requires a configured SIP/telephony provider account,
            approved caller ID/DID numbers, and compliance with applicable telecom regulations.
            Set <code>CALL_MODE=browser</code> for WebRTC testing without PSTN charges.
          </Typography>
        </Alert>
      </SettingSection>

      {/* Calling Configuration */}
      <SettingSection title="Calling Configuration" icon={<AccessTime />}>
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <EnvVarField
              label="Call Concurrency"
              envKey="CALL_CONCURRENCY"
              description="Number of simultaneous calls. Default: 1 (one-by-one)"
            />
            <EnvVarField
              label="Max Retries"
              envKey="MAX_RETRIES"
              description="Maximum retry attempts for failed/no-answer calls. Default: 2"
            />
            <EnvVarField
              label="Retry Delay (seconds)"
              envKey="RETRY_DELAY_SECONDS"
              description="Wait time between retry attempts. Default: 300 (5 minutes)"
            />
            <EnvVarField
              label="Max Call Duration (seconds)"
              envKey="MAX_CALL_DURATION_SECONDS"
              description="Maximum call length before auto-disconnect. Default: 300"
            />
          </Grid>
          <Grid item xs={12} md={6}>
            <EnvVarField
              label="Calling Start Time"
              envKey="CALLING_START_TIME"
              description="e.g. 09:00 — When calls are allowed to start"
            />
            <EnvVarField
              label="Calling End Time"
              envKey="CALLING_END_TIME"
              description="e.g. 18:00 — When calls must stop"
            />
            <EnvVarField
              label="Calling Timezone"
              envKey="CALLING_TIMEZONE"
              description="e.g. Asia/Kolkata — IANA timezone for calling hours"
            />
            <EnvVarField
              label="Default Country Code"
              envKey="DEFAULT_COUNTRY_CODE"
              description="ISO 3166-1 alpha-2 code for phone normalization. Default: IN"
            />
          </Grid>
        </Grid>
      </SettingSection>

      {/* Recording & Storage */}
      <SettingSection title="Recording & Storage" icon={<Storage />}>
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <EnvVarField
              label="Record Calls"
              envKey="RECORD_CALLS"
              description="Enable call recording. Options: true | false. Requires S3 storage."
            />
            <EnvVarField
              label="S3 Endpoint"
              envKey="S3_ENDPOINT"
              description="S3-compatible endpoint (leave blank for AWS S3)"
            />
            <EnvVarField
              label="S3 Bucket"
              envKey="S3_BUCKET"
              description="Bucket name for storing recordings"
            />
          </Grid>
          <Grid item xs={12} md={6}>
            <EnvVarField
              label="S3 Region"
              envKey="S3_REGION"
              description="e.g. ap-south-1 for AWS Mumbai"
            />
            <EnvVarField
              label="S3 Access Key"
              envKey="S3_ACCESS_KEY"
              isSecret
              description="S3 access key ID"
            />
            <EnvVarField
              label="S3 Secret Key"
              envKey="S3_SECRET_KEY"
              isSecret
              description="S3 secret access key"
            />
          </Grid>
        </Grid>
        <Alert severity="info" sx={{ mt: 1 }}>
          <Typography variant="body2">
            Recordings are stored in S3-compatible object storage. Never store audio files in MongoDB.
            Ensure your bucket has appropriate lifecycle policies for data retention compliance.
          </Typography>
        </Alert>
      </SettingSection>

      {/* .env Files Reference */}
      <Paper sx={{ p: 3, borderRadius: 2, bgcolor: 'grey.50' }}>
        <Typography variant="subtitle2" fontWeight={700} gutterBottom>Configuration Files</Typography>
        <Divider sx={{ mb: 2 }} />
        <Grid container spacing={2}>
          {[
            { path: 'backend/.env', desc: 'Main backend configuration (DB, Redis, AI, Telephony, JWT)' },
            { path: 'frontend/.env', desc: 'Frontend config (API URL, Socket URL)' },
            { path: 'agent/.env', desc: 'AI Agent service config (LiveKit, OpenAI)' },
          ].map(({ path, desc }) => (
            <Grid item xs={12} md={4} key={path}>
              <Paper sx={{ p: 2, borderRadius: 1.5 }}>
                <Typography variant="body2" fontFamily="monospace" fontWeight={700} color="primary.main">
                  {path}
                </Typography>
                <Typography variant="caption" color="text.secondary">{desc}</Typography>
              </Paper>
            </Grid>
          ))}
        </Grid>
        <Alert severity="warning" sx={{ mt: 2 }}>
          <Typography variant="body2">
            Copy <code>.env.example</code> to <code>.env</code> in each directory and fill in your credentials.
            Never commit <code>.env</code> files to version control.
          </Typography>
        </Alert>
      </Paper>
    </Box>
  );
}
