import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import duration from 'dayjs/plugin/duration';
dayjs.extend(relativeTime);
dayjs.extend(duration);

export const formatDate = (date) => date ? dayjs(date).format('MMM D, YYYY h:mm A') : '—';
export const formatDateShort = (date) => date ? dayjs(date).format('MMM D, YYYY') : '—';
export const fromNow = (date) => date ? dayjs(date).fromNow() : '—';

export const formatDuration = (seconds) => {
  if (!seconds) return '0s';
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s > 0 ? `${m}m ${s}s` : `${m}m`;
};

export const STATUS_COLORS = {
  PENDING: 'default',
  QUEUED: 'info',
  CALLING: 'warning',
  CONNECTED: 'primary',
  COMPLETED: 'success',
  FAILED: 'error',
  NO_ANSWER: 'warning',
  BUSY: 'warning',
  INVALID: 'error',
  SKIPPED: 'default',
  DRAFT: 'default',
  READY: 'info',
  RUNNING: 'success',
  PAUSED: 'warning',
  STOPPED: 'error',
  INITIATED: 'info',
  RINGING: 'warning',
  IN_PROGRESS: 'primary',
  CANCELLED: 'default',
  INTERESTED: 'success',
  NOT_INTERESTED: 'error',
  CALL_BACK: 'warning',
  QUALIFIED: 'success',
  NOT_QUALIFIED: 'error',
  WRONG_NUMBER: 'error',
  DO_NOT_CALL: 'error',
  NO_RESPONSE: 'default',
  OTHER: 'default',
};

export const OUTCOME_COLORS = {
  INTERESTED: '#10b981',
  NOT_INTERESTED: '#ef4444',
  CALL_BACK: '#f59e0b',
  QUALIFIED: '#6366f1',
  NOT_QUALIFIED: '#94a3b8',
  WRONG_NUMBER: '#ef4444',
  DO_NOT_CALL: '#dc2626',
  NO_RESPONSE: '#94a3b8',
  OTHER: '#64748b',
};

export const truncate = (str, n = 50) => str && str.length > n ? str.slice(0, n) + '…' : str || '';

export const buildFormData = (obj) => {
  const fd = new FormData();
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== undefined && v !== null) fd.append(k, typeof v === 'object' && !(v instanceof File) ? JSON.stringify(v) : v);
  });
  return fd;
};
