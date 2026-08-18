import React, { useState, useEffect, useRef } from 'react';
import {
  Box, Paper, Typography, Button, CircularProgress, Chip, Avatar,
  Divider, TextField, Grid, IconButton, Tooltip, MenuItem, Select,
  FormControl, InputLabel, Table, TableHead, TableRow, TableCell,
  TableBody, TableContainer, Tab, Tabs,
} from '@mui/material';
import { SmartToy, Person, Send, Delete, Settings, Download, Save } from '@mui/icons-material';
import { useGetAgentStatusQuery } from '../store/api/agentApi';
import { useGetCampaignsQuery } from '../store/api/campaignApi';
import { baseApi } from '../store/api/baseApi';
import { PageHeader, StatusChip } from '../components/common';
import { useSnackbar } from 'notistack';

const saveConversationApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    saveConversation: b.mutation({ query: (data) => ({ url: '/agent/conversation', method: 'POST', body: data }) }),
    getContacts: b.query({ query: (params) => ({ url: '/contacts', params }) }),
  }),
  overrideExisting: false,
});
const { useSaveConversationMutation, useGetContactsQuery } = saveConversationApi;

function ChatBubble({ msg }) {
  if (msg.role === 'system') {
    return (
      <Box sx={{ textAlign: 'center', my: 0.5 }}>
        <Chip label={msg.content} size="small" variant="outlined" sx={{ fontSize: 11, color: 'text.secondary', borderStyle: 'dashed' }} />
      </Box>
    );
  }
  const isAI = msg.role === 'assistant';
  return (
    <Box sx={{ display: 'flex', gap: 1.5, flexDirection: isAI ? 'row' : 'row-reverse', alignItems: 'flex-end' }}>
      <Avatar sx={{ width: 34, height: 34, bgcolor: isAI ? 'primary.main' : 'secondary.main', flexShrink: 0, mb: 0.5 }}>
        {isAI ? <SmartToy sx={{ fontSize: 18 }} /> : <Person sx={{ fontSize: 18 }} />}
      </Avatar>
      <Box sx={{ maxWidth: '74%', px: 2, py: 1.25, borderRadius: isAI ? '4px 16px 16px 16px' : '16px 4px 16px 16px', bgcolor: isAI ? 'primary.50' : 'grey.100', border: '1px solid', borderColor: isAI ? 'primary.200' : 'grey.300' }}>
        <Typography variant="caption" color={isAI ? 'primary.main' : 'text.secondary'} fontWeight={700} display="block" sx={{ mb: 0.5 }}>
          {isAI ? '🤖 AI Agent' : '👤 You'}
        </Typography>
        <Typography variant="body2" sx={{ lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>{msg.content}</Typography>
      </Box>
    </Box>
  );
}

export default function AgentTestPage() {
  const [tab, setTab] = useState(0);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [selectedCampaignId, setSelectedCampaignId] = useState('');
  const [contactName, setContactName] = useState('Tushar');
  const [showConfig, setShowConfig] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const bottomRef = useRef(null);
  const { enqueueSnackbar } = useSnackbar();

  const { data: statusData } = useGetAgentStatusQuery();
  const { data: campaignsData } = useGetCampaignsQuery({ limit: 100 });
  const { data: contactsData } = useGetContactsQuery({ campaignId: selectedCampaignId, limit: 100 }, { skip: !selectedCampaignId });
  const [saveConversation] = useSaveConversationMutation();

  const campaigns = campaignsData?.data?.data || [];
  const contacts = contactsData?.data?.data || [];
  const selectedCampaign = campaigns.find((c) => c._id === selectedCampaignId);
  const agentStatus = statusData?.data;

  const systemPrompt = selectedCampaign
    ? `${selectedCampaign.agentPrompt || ''}\n\nCampaign: ${selectedCampaign.name}\nObjective: ${selectedCampaign.objective || ''}\nCustomer Name: ${contactName}\n\nKeep responses SHORT and NATURAL (2-3 sentences). Be conversational and friendly.`
    : customPrompt || `You are a helpful AI voice assistant. The user's name is ${contactName}. Greet them warmly and help them.`;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    setMessages([{ role: 'system', content: selectedCampaign ? `Campaign loaded: ${selectedCampaign.name}` : 'Type a message to start chatting' }]);
  }, [selectedCampaignId]);

  const [thinking, setThinking] = useState(false);

  async function sendMessage() {
    const text = input.trim();
    if (!text || thinking) return;
    setInput('');
    const userMsg = { role: 'user', content: text };
    const history = [...messages.filter((m) => m.role !== 'system'), userMsg];
    setMessages((prev) => [...prev, userMsg]);
    setThinking(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/agent/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token') || sessionStorage.getItem('token') || ''}` },
        body: JSON.stringify({ message: text, systemPrompt, history: history.slice(-20) }),
      });
      const data = await res.json();
      const reply = data?.data?.response || '(No response)';
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'system', content: `Error: ${err.message}` }]);
    } finally {
      setThinking(false);
    }
  }

  async function handleSaveConversation() {
    const chatMessages = messages.filter((m) => m.role !== 'system');
    if (!chatMessages.length) return enqueueSnackbar('No messages to save', { variant: 'warning' });
    try {
      await saveConversation({ campaignId: selectedCampaignId || null, contactName, messages: chatMessages }).unwrap();
      enqueueSnackbar('Conversation saved!', { variant: 'success' });
    } catch {
      enqueueSnackbar('Failed to save conversation', { variant: 'error' });
    }
  }

  function downloadContacts() {
    if (!selectedCampaignId) return;
    const token = localStorage.getItem('token') || sessionStorage.getItem('token') || '';
    window.open(`${import.meta.env.VITE_API_URL}/contacts/download?campaignId=${selectedCampaignId}&token=${token}`, '_blank');
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  }

  const outcomeColor = { INTERESTED: 'success', NOT_INTERESTED: 'error', CALL_BACK: 'warning', PENDING: 'default', COMPLETED: 'success', FAILED: 'error' };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 120px)' }}>
      <PageHeader
        title="Agent Test"
        subtitle="Select a campaign, chat with the AI, and save the conversation"
        action={
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Tooltip title="Settings"><IconButton onClick={() => setShowConfig((s) => !s)} size="small" color={showConfig ? 'primary' : 'default'}><Settings /></IconButton></Tooltip>
            <Tooltip title="Save conversation"><IconButton onClick={handleSaveConversation} size="small" color="primary"><Save /></IconButton></Tooltip>
            <Tooltip title="Clear chat"><IconButton onClick={() => setMessages([{ role: 'system', content: 'Chat cleared' }])} size="small"><Delete /></IconButton></Tooltip>
          </Box>
        }
      />

      {/* Status */}
      {agentStatus && (
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mb: 2 }}>
          {[{ label: 'AI', value: agentStatus.ai, ok: agentStatus.ai === 'ok' }, { label: 'Provider', value: agentStatus.provider }, { label: 'Mode', value: agentStatus.callMode }].map(({ label, value, ok }) => (
            <Chip key={label} label={`${label}: ${value || '—'}`} size="small" color={ok ? 'success' : 'default'} variant="outlined" sx={{ fontSize: 11, height: 24 }} />
          ))}
        </Box>
      )}

      {/* Campaign selector + config */}
      <Paper sx={{ p: 2, mb: 2, borderRadius: 2 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={4}>
            <FormControl fullWidth size="small">
              <InputLabel>Select Campaign</InputLabel>
              <Select value={selectedCampaignId} label="Select Campaign" onChange={(e) => setSelectedCampaignId(e.target.value)}>
                <MenuItem value="">— No Campaign (Custom) —</MenuItem>
                {campaigns.map((c) => (
                  <MenuItem key={c._id} value={c._id}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      {c.name}
                      <StatusChip status={c.status} size="small" />
                    </Box>
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} sm={3}>
            <TextField label="Contact Name" fullWidth size="small" value={contactName} onChange={(e) => setContactName(e.target.value)} />
          </Grid>
          {selectedCampaign && (
            <Grid item xs={12} sm={5}>
              <Box sx={{ p: 1.5, bgcolor: 'primary.50', borderRadius: 1, border: '1px solid', borderColor: 'primary.100' }}>
                <Typography variant="caption" color="primary.main" fontWeight={700}>{selectedCampaign.agentName || 'AI Agent'}</Typography>
                <Typography variant="caption" display="block" color="text.secondary" noWrap>{selectedCampaign.objective || selectedCampaign.description}</Typography>
              </Box>
            </Grid>
          )}
          {!selectedCampaign && showConfig && (
            <Grid item xs={12}>
              <TextField label="Custom AI Prompt" fullWidth multiline rows={2} size="small" value={customPrompt} onChange={(e) => setCustomPrompt(e.target.value)} />
            </Grid>
          )}
        </Grid>
      </Paper>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Chat" />
        <Tab label={`Contacts ${contacts.length ? `(${contacts.length})` : ''}`} disabled={!selectedCampaignId} />
      </Tabs>

      {tab === 0 && (
        <Paper sx={{ flex: 1, borderRadius: 2, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0 }}>
          <Box sx={{ flex: 1, overflowY: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 1.5, bgcolor: 'grey.50' }}>
            {messages.map((msg, i) => <ChatBubble key={i} msg={msg} />)}
            {thinking && (
              <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-end' }}>
                <Avatar sx={{ width: 34, height: 34, bgcolor: 'primary.main', flexShrink: 0, mb: 0.5 }}><SmartToy sx={{ fontSize: 18 }} /></Avatar>
                <Box sx={{ px: 2, py: 1.25, borderRadius: '4px 16px 16px 16px', bgcolor: 'primary.50', border: '1px solid', borderColor: 'primary.200', display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CircularProgress size={14} />
                  <Typography variant="body2" color="text.secondary">AI is thinking…</Typography>
                </Box>
              </Box>
            )}
            <div ref={bottomRef} />
          </Box>
          <Box sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', display: 'flex', gap: 1.5, alignItems: 'flex-end' }}>
            <TextField fullWidth multiline maxRows={4} size="small" placeholder="Type your message… (Enter to send)" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={handleKeyDown} disabled={thinking} sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }} />
            <Button variant="contained" onClick={sendMessage} disabled={!input.trim() || thinking} sx={{ borderRadius: 3, px: 2.5, py: 1, minWidth: 'unset', flexShrink: 0 }}>
              {thinking ? <CircularProgress size={20} color="inherit" /> : <Send />}
            </Button>
          </Box>
        </Paper>
      )}

      {tab === 1 && (
        <Paper sx={{ borderRadius: 2, flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid', borderColor: 'divider' }}>
            <Typography fontWeight={600}>{selectedCampaign?.name} — Contacts</Typography>
            <Button startIcon={<Download />} variant="outlined" size="small" onClick={downloadContacts}>Download CSV</Button>
          </Box>
          <TableContainer sx={{ flex: 1, overflowY: 'auto' }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Phone</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Company</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Outcome</TableCell>
                  <TableCell>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {contacts.length === 0 ? (
                  <TableRow><TableCell colSpan={7} align="center" sx={{ py: 4, color: 'text.secondary' }}>No contacts found</TableCell></TableRow>
                ) : contacts.map((c) => (
                  <TableRow key={c._id} hover>
                    <TableCell fontWeight={600}>{c.name || '—'}</TableCell>
                    <TableCell>{c.phoneNumber}</TableCell>
                    <TableCell>{c.email || '—'}</TableCell>
                    <TableCell>{c.company || '—'}</TableCell>
                    <TableCell><StatusChip status={c.status} /></TableCell>
                    <TableCell>{c.outcome ? <Chip label={c.outcome} size="small" color={outcomeColor[c.outcome] || 'default'} variant="outlined" sx={{ fontSize: 11 }} /> : '—'}</TableCell>
                    <TableCell>
                      <Button size="small" variant="outlined" onClick={() => { setContactName(c.name || 'User'); setTab(0); setMessages([{ role: 'system', content: `Chatting as ${c.name} from ${selectedCampaign?.name}` }]); }}>
                        Chat as this contact
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </Box>
  );
}
