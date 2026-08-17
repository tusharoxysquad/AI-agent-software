import React, { useState } from 'react';
import {
  Box, Paper, Table, TableBody, TableCell, TableContainer, TableHead,
  TableRow, TablePagination, TextField, InputAdornment, MenuItem,
  Select, FormControl, InputLabel, IconButton, Tooltip, Button,
} from '@mui/material';
import { Search, Delete, Visibility, Refresh } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from 'notistack';
import { useGetContactsQuery, useDeleteContactMutation } from '../store/api/contactApi';
import { useGetCampaignsQuery } from '../store/api/campaignApi';
import { PageHeader, StatusChip, EmptyState, TableSkeleton, ConfirmDialog } from '../components/common';
import { formatDate } from '../utils';

export default function ContactsPage() {
  const navigate = useNavigate();
  const { enqueueSnackbar } = useSnackbar();
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [campaignFilter, setCampaignFilter] = useState('');
  const [deleteId, setDeleteId] = useState(null);

  const { data, isLoading, refetch } = useGetContactsQuery({
    page: page + 1, limit: rowsPerPage,
    ...(search && { search }),
    ...(statusFilter && { status: statusFilter }),
    ...(campaignFilter && { campaignId: campaignFilter }),
  });
  const { data: campaignsData } = useGetCampaignsQuery({ limit: 100 });
  const [deleteContact, { isLoading: deleting }] = useDeleteContactMutation();

  const contacts = data?.data?.data || [];
  const total = data?.data?.total || 0;
  const campaigns = campaignsData?.data?.data || [];

  const handleDelete = async () => {
    try {
      await deleteContact(deleteId).unwrap();
      enqueueSnackbar('Contact deleted', { variant: 'success' });
      setDeleteId(null);
    } catch (err) {
      enqueueSnackbar(err?.data?.message || 'Delete failed', { variant: 'error' });
    }
  };

  return (
    <Box>
      <PageHeader title="Contacts" subtitle={`${total} total contacts`} />

      <Paper sx={{ borderRadius: 2 }}>
        <Box sx={{ p: 2, display: 'flex', gap: 2, flexWrap: 'wrap', borderBottom: '1px solid', borderColor: 'divider' }}>
          <TextField
            size="small"
            placeholder="Search name, phone, email..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }}
            sx={{ minWidth: 240 }}
          />
          <FormControl size="small" sx={{ minWidth: 140 }}>
            <InputLabel>Status</InputLabel>
            <Select value={statusFilter} label="Status" onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}>
              <MenuItem value="">All</MenuItem>
              {['PENDING', 'QUEUED', 'CALLING', 'COMPLETED', 'FAILED', 'NO_ANSWER', 'BUSY', 'INVALID', 'SKIPPED'].map((s) => (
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
                <TableCell>Name</TableCell>
                <TableCell>Phone</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Campaign</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Attempts</TableCell>
                <TableCell>Outcome</TableCell>
                <TableCell>Last Call</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={9}><TableSkeleton rows={5} cols={9} /></TableCell></TableRow>
              ) : contacts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9}>
                    <EmptyState icon="👥" title="No contacts found" description="Import contacts via a campaign to get started" />
                  </TableCell>
                </TableRow>
              ) : (
                contacts.map((c) => (
                  <TableRow key={c._id} hover>
                    <TableCell fontWeight={600}>{c.name || '—'}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: 13 }}>{c.phoneNumber}</TableCell>
                    <TableCell sx={{ fontSize: 13 }}>{c.email || '—'}</TableCell>
                    <TableCell sx={{ fontSize: 13 }}>
                      {c.campaignId?.name || '—'}
                    </TableCell>
                    <TableCell><StatusChip status={c.status} /></TableCell>
                    <TableCell>{c.attemptCount}</TableCell>
                    <TableCell>
                      {c.outcome ? <StatusChip status={c.outcome} /> : '—'}
                    </TableCell>
                    <TableCell sx={{ fontSize: 12 }}>{formatDate(c.lastAttemptAt)}</TableCell>
                    <TableCell align="right">
                      <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
                        {c.lastCallId && (
                          <Tooltip title="View Last Call">
                            <IconButton size="small" onClick={() => navigate(`/calls/${c.lastCallId._id || c.lastCallId}`)}>
                              <Visibility fontSize="small" />
                            </IconButton>
                          </Tooltip>
                        )}
                        <Tooltip title="Delete">
                          <IconButton size="small" color="error" onClick={() => setDeleteId(c._id)}>
                            <Delete fontSize="small" />
                          </IconButton>
                        </Tooltip>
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

      {deleteId && (
        <ConfirmDialog
          open
          title="Delete Contact"
          message="Delete this contact? This action cannot be undone."
          onConfirm={handleDelete}
          onCancel={() => setDeleteId(null)}
          loading={deleting}
        />
      )}
    </Box>
  );
}
