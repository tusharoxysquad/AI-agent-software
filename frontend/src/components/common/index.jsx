import React from 'react';
import { Chip, Skeleton, Box, Typography, Paper } from '@mui/material';
import { STATUS_COLORS } from '../../utils';

export function StatusChip({ status, size = 'small' }) {
  if (!status) return null;
  return (
    <Chip
      label={status.replace(/_/g, ' ')}
      color={STATUS_COLORS[status] || 'default'}
      size={size}
      sx={{ fontWeight: 600, fontSize: 11 }}
    />
  );
}

export function StatCard({ title, value, icon, color = 'primary.main', loading }) {
  return (
    <Paper sx={{ p: 2.5, borderRadius: 2, height: '100%' }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <Box>
          <Typography variant="body2" color="text.secondary" fontWeight={500} gutterBottom>
            {title}
          </Typography>
          {loading ? (
            <Skeleton width={60} height={40} />
          ) : (
            <Typography variant="h4" fontWeight={700} color="text.primary">
              {value ?? 0}
            </Typography>
          )}
        </Box>
        <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: `${color}15`, color }}>
          {icon}
        </Box>
      </Box>
    </Paper>
  );
}

export function EmptyState({ icon, title, description, action }) {
  return (
    <Box sx={{ textAlign: 'center', py: 8, px: 2 }}>
      <Box sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }}>{icon}</Box>
      <Typography variant="h6" fontWeight={600} gutterBottom>{title}</Typography>
      {description && <Typography color="text.secondary" sx={{ mb: 3 }}>{description}</Typography>}
      {action}
    </Box>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 3, flexWrap: 'wrap', gap: 2 }}>
      <Box>
        <Typography variant="h5" fontWeight={700}>{title}</Typography>
        {subtitle && <Typography color="text.secondary" variant="body2" sx={{ mt: 0.5 }}>{subtitle}</Typography>}
      </Box>
      {action && <Box>{action}</Box>}
    </Box>
  );
}

export function TableSkeleton({ rows = 5, cols = 5 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <Box key={i} sx={{ display: 'flex', gap: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          {Array.from({ length: cols }).map((_, j) => (
            <Skeleton key={j} width={`${100 / cols}%`} height={24} />
          ))}
        </Box>
      ))}
    </>
  );
}

export function ConfirmDialog({ open, title, message, onConfirm, onCancel, confirmColor = 'error', loading }) {
  const { Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Button } = require('@mui/material');
  return (
    <Dialog open={open} onClose={onCancel} maxWidth="xs" fullWidth>
      <DialogTitle fontWeight={600}>{title}</DialogTitle>
      <DialogContent>
        <DialogContentText>{message}</DialogContentText>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onCancel} disabled={loading}>Cancel</Button>
        <Button onClick={onConfirm} color={confirmColor} variant="contained" disabled={loading}>
          {loading ? 'Processing...' : 'Confirm'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
