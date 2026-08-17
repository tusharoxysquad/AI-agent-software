import React, { useState } from 'react';
import {
  Box, Paper, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TablePagination, TextField, InputAdornment, MenuItem,
  Select, FormControl, InputLabel, IconButton, Tooltip, Chip,
} from '@mui/material';
import { Search, Visibility, Refresh, Replay } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { useGetCallsQuery, useRetryCallMutation } from '../store/api/callApi';
import { useGetCampaignsQuery } from '../store/api/campaignApi';
import { PageHeader, StatusChip, EmptyState, TableSkeleton } from '../components/common';
import { formatDate, formatDuration } from '../utils';

export default function CallsPage() {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [statusFilter, setStatusFilter] = useState('');
  const [campaignFilter, setCampaignFilter] = useState('');

  const { data, isLoading, refetch } = useGetCallsQuery({
    page: page + 1, limit: rowsPerPage,
    ...(statusFilter && { status: statusFilter }),
    ...(campaignFilter && { campaignId: campaignFilter }),
  });
  const { data: campaignsData } = useGetCampaignsQuery({ limit: 100 });
  const [retryCall, { isLoading: retrying }] = useRetryCallMutation();

  const calls = data?.data?.data || [];
  const total = data?.data?.total || 0;
  const campaigns = campaignsData?.data?.data || [];

  const handleRetry = async (id, e) => {
    e.stopPropagation();
    try {
      await retryCall(id).unwrap();
      enqueueSnackbar('Call retry scheduled', { variant: 'success' });
    } catch (err) {
      enqueueSnackbar(err?.data?.message || 'Retry failed', { variant: 'error' });
    }
  };

  return (
    <Box>
      <PageHeader title="Call History" subtitle={`${total} total calls`} />

      <Paper sx={{ borderRadius: 2 }}>
        <Box sx={{ p: 2, display: 'flex', gap: 2, flexWrap: 'wrap', borderBottom: '1px solid', borderColor: 'divider' }}>
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>Status</InputLabel>
            <Select value={statusFilter} label="Status" onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}>
              <MenuItem value="">All</MenuItem>
              {['INITIATED', 'RINGING', 'CONNECTED', 'IN_PROGRESS', 'COMPLETED', 'FAILED', 'NO_ANSWER', 'BUSY', 'CANCELLED'].map((s) => (
                <MenuItem key={s} value={s}>{s}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Campaign</InputLabel>
            <Select value={campaignFilter} label="Campaign" onChange={(e) => { setCampaignFilter(e.target.value); setPage(0); }}>
              <MenuItem value="">All Campaigns</MenuItem>
              {campaigns.map((c) => <MenuItem key={c._id} value={c._id}>{c.name}</MenuItem>)}
            </Select>
          </FormControl>
          <Box sx={{ flexGrow: 1 }} />
          <Tooltip title="Refresh"><IconButton onClick={refetch} size="small"><Refresh /></IconButton></Tooltip>
        </Box>

        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Contact</TableCell>
                <TableCell>Phone</TableCell>
                <TableCell>Campaign</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Duration</TableCell>
                <TableCell>Attempt</TableCell>
                <TableCell>Outcome</TableCell>
                <TableCell>Started</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={9}><TableSkeleton rows={5} cols={9} /></TableCell></TableRow>
              ) : calls.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9}>
                    <EmptyState icon="📞" title="No calls yet" description="Calls will appear here once a campaign is started" />
                  </TableCell>
                </TableRow>
              ) : (
                calls.map((call) => (
                  <TableRow key={call._id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/calls/${call._id}`)}>
                    <TableCell fontWeight={600}>{call.contactId?.name || '—'}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: 13 }}>{call.phoneNumber}</TableCell>
                    <TableCell sx={{ fontSize: 13 }}>{call.campaignId?.name || '—'}</TableCell>
                    <TableCell><StatusChip status={call.status} /></TableCell>
                    <TableCell>{call.duration > 0 ? formatDuration(call.duration) : '—'}</TableCell>
                    <TableCell>{call.attemptNumber}</TableCell>
                    <TableCell>
                      {call.aiOutcome?.outcome ? (
                        <Chip label={call.aiOutcome.outcome.replace(/_/g, ' ')} size="small" variant="outlined" sx={{ fontSize: 11 }} />
                      ) : '—'}
                    </TableCell>
                    <TableCell sx={{ fontSize: 12 }}>{formatDate(call.startedAt)}</TableCell>
                    <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                      <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                        <Tooltip title="View Details">
                          <IconButton size="small" onClick={() => navigate(`/calls/${call._id}`)}><Visibility fontSize="small" /></IconButton>
                        </Tooltip>
                        {['FAILED', 'NO_ANSWER', 'BUSY'].includes(call.status) && (
                          <Tooltip title="Retry">
                            <IconButton size="small" color="primary" onClick={(e) => handleRetry(call._id, e)} disabled={retrying}>
                              <Replay fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div"
          count={total}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => { setRowsPerPage(+e.target.value); setPage(0); }}
          rowsPerPageOptions={[10, 20, 50, 100]}
        />
      </Paper>
    </Box>
  );
}
