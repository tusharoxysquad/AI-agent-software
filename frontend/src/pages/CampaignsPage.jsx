import React, { useState } from 'react';
import {
  Box, Button, Paper, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, IconButton, Tooltip, LinearProgress, Chip,
  TablePagination, TextField, InputAdornment, MenuItem, Select, FormControl, InputLabel,
} from '@mui/material';
import { Add, PlayArrow, Pause, Stop, Visibility, Delete, Search, Refresh } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import {
  useGetCampaignsQuery, useStartCampaignMutation, usePauseCampaignMutation,
  useResumeCampaignMutation, useStopCampaignMutation, useDeleteCampaignMutation,
} from '../store/api/campaignApi';
import { PageHeader, StatusChip, EmptyState, TableSkeleton, ConfirmDialog } from '../components/common';
import { formatDate } from '../utils';

export default function CampaignsPage() {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [statusFilter, setStatusFilter] = useState('');
  const [confirm, setConfirm] = useState(null);

  const { data, isLoading, refetch } = useGetCampaignsQuery({ page: page + 1, limit: rowsPerPage, ...(statusFilter && { status: statusFilter }) });
  const [startCampaign, { isLoading: starting }] = useStartCampaignMutation();
  const [pauseCampaign, { isLoading: pausing }] = usePauseCampaignMutation();
  const [resumeCampaign, { isLoading: resuming }] = useResumeCampaignMutation();
  const [stopCampaign, { isLoading: stopping }] = useStopCampaignMutation();
  const [deleteCampaign, { isLoading: deleting }] = useDeleteCampaignMutation();

  const campaigns = data?.data?.data || [];
  const total = data?.data?.total || 0;

  const handleAction = async (action, id, label) => {
    try {
      const actions = { start: startCampaign, pause: pauseCampaign, resume: resumeCampaign, stop: stopCampaign, delete: deleteCampaign };
      await actions[action](id).unwrap();
      enqueueSnackbar(`Campaign ${label} successfully`, { variant: 'success' });
      setConfirm(null);
    } catch (err) {
      enqueueSnackbar(err?.data?.message || `Failed to ${label} campaign`, { variant: 'error' });
    }
  };

  return (
    <Box>
      <PageHeader
        title="Campaigns"
        subtitle={`${total} total campaigns`}
        action={
          <Button variant="contained" startIcon={<Add />} onClick={() => navigate('/campaigns/new')}>
            New Campaign
          </Button>
        }
      />

      <Paper sx={{ borderRadius: 2 }}>
        <Box sx={{ p: 2, display: 'flex', gap: 2, alignItems: 'center', borderBottom: '1px solid', borderColor: 'divider' }}>
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>Status</InputLabel>
            <Select value={statusFilter} label="Status" onChange={(e) => setStatusFilter(e.target.value)}>
              <MenuItem value="">All</MenuItem>
              {['DRAFT', 'READY', 'RUNNING', 'PAUSED', 'STOPPED', 'COMPLETED', 'FAILED'].map((s) => (
                <MenuItem key={s} value={s}>{s}</MenuItem>
              ))}
            </Select>
          </FormControl>
          <Box sx={{ flexGrow: 1 }} />
          <Tooltip title="Refresh">
            <IconButton onClick={refetch} size="small"><Refresh /></IconButton>
          </Tooltip>
        </Box>

        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Progress</TableCell>
                <TableCell>Contacts</TableCell>
                <TableCell>Completed</TableCell>
                <TableCell>Failed</TableCell>
                <TableCell>Created</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={8}><TableSkeleton rows={5} cols={8} /></TableCell></TableRow>
              ) : campaigns.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8}>
                    <EmptyState
                      icon="📋"
                      title="No campaigns yet"
                      description="Create your first campaign to start making AI-powered calls"
                      action={<Button variant="contained" startIcon={<Add />} onClick={() => navigate('/campaigns/new')}>Create Campaign</Button>}
                    />
                  </TableCell>
                </TableRow>
              ) : (
                campaigns.map((c) => (
                  <TableRow key={c._id} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/campaigns/${c._id}`)}>
                    <TableCell>
                      <Box fontWeight={600}>{c.name}</Box>
                      {c.description && <Box sx={{ fontSize: 12, color: 'text.secondary' }}>{c.description.slice(0, 50)}</Box>}
                    </TableCell>
                    <TableCell><StatusChip status={c.status} /></TableCell>
                    <TableCell sx={{ minWidth: 140 }}>
                      <Box sx={{ fontSize: 12, color: 'text.secondary', mb: 0.5 }}>
                        {c.completedContacts}/{c.totalContacts}
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={c.totalContacts > 0 ? (c.completedContacts / c.totalContacts) * 100 : 0}
                        sx={{ height: 6, borderRadius: 3 }}
                      />
                    </TableCell>
                    <TableCell>{c.totalContacts}</TableCell>
                    <TableCell sx={{ color: 'success.main', fontWeight: 600 }}>{c.completedContacts}</TableCell>
                    <TableCell sx={{ color: 'error.main', fontWeight: 600 }}>{c.failedContacts}</TableCell>
                    <TableCell sx={{ fontSize: 12 }}>{formatDate(c.createdAt)}</TableCell>
                    <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                      <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                        <Tooltip title="View">
                          <IconButton size="small" onClick={() => navigate(`/campaigns/${c._id}`)}><Visibility fontSize="small" /></IconButton>
                        </Tooltip>
                        {['DRAFT', 'READY', 'STOPPED'].includes(c.status) && (
                          <Tooltip title="Start">
                            <IconButton size="small" color="success" onClick={() => setConfirm({ action: 'start', id: c._id, label: 'started', title: 'Start Campaign', message: `Start "${c.name}"?` })}>
                              <PlayArrow fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {c.status === 'RUNNING' && (
                          <Tooltip title="Pause">
                            <IconButton size="small" color="warning" onClick={() => handleAction('pause', c._id, 'paused')}>
                              <Pause fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {c.status === 'PAUSED' && (
                          <Tooltip title="Resume">
                            <IconButton size="small" color="success" onClick={() => handleAction('resume', c._id, 'resumed')}>
                              <PlayArrow fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {['RUNNING', 'PAUSED'].includes(c.status) && (
                          <Tooltip title="Stop">
                            <IconButton size="small" color="error" onClick={() => setConfirm({ action: 'stop', id: c._id, label: 'stopped', title: 'Stop Campaign', message: `Stop "${c.name}"? This cannot be undone.` })}>
                              <Stop fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        {['DRAFT', 'READY', 'STOPPED', 'COMPLETED'].includes(c.status) && (
                          <Tooltip title="Delete">
                            <IconButton size="small" color="error" onClick={() => setConfirm({ action: 'delete', id: c._id, label: 'deleted', title: 'Delete Campaign', message: `Delete "${c.name}"? This action cannot be undone.` })}>
                              <Delete fontSize="small" />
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
          rowsPerPageOptions={[5, 10, 25, 50]}
        />
      </Paper>

      {confirm && (
        <ConfirmDialog
          open
          title={confirm.title}
          message={confirm.message}
          onConfirm={() => handleAction(confirm.action, confirm.id, confirm.label)}
          onCancel={() => setConfirm(null)}
          loading={starting || stopping || deleting}
          confirmColor={['stop', 'delete'].includes(confirm.action) ? 'error' : 'primary'}
        />
      )}
    </Box>
  );
}
