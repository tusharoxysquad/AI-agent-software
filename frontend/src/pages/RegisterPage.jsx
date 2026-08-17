import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Box, Paper, Typography, TextField, Button, Link, CircularProgress, MenuItem } from '@mui/material';
import { SmartToy } from '@mui/icons-material';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useRegisterMutation } from '../store/api/authApi';
import { setCredentials } from '../store/slices/authSlice';
import { useSnackbar } from 'notistack';

const schema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['ADMIN', 'USER']).default('ADMIN'),
});

export default function RegisterPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { enqueueSnackbar } = useSnackbar();
  const [register, { isLoading }] = useRegisterMutation();

  const { register: reg, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { role: 'ADMIN' },
  });

  const onSubmit = async (data) => {
    try {
      const res = await register(data).unwrap();
      dispatch(setCredentials(res.data));
      enqueueSnackbar('Account created!', { variant: 'success' });
      navigate('/');
    } catch (err) {
      enqueueSnackbar(err?.data?.message || 'Registration failed', { variant: 'error' });
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'background.default', p: 2 }}>
      <Paper sx={{ p: 4, width: '100%', maxWidth: 420, borderRadius: 3 }}>
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <SmartToy sx={{ fontSize: 48, color: 'primary.main', mb: 1 }} />
          <Typography variant="h5" fontWeight={700}>Create Account</Typography>
          <Typography color="text.secondary" variant="body2">Get started with VoiceAI Platform</Typography>
        </Box>
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TextField label="Full Name" fullWidth {...reg('name')} error={!!errors.name} helperText={errors.name?.message} />
          <TextField label="Email" type="email" fullWidth {...reg('email')} error={!!errors.email} helperText={errors.email?.message} />
          <TextField label="Password" type="password" fullWidth {...reg('password')} error={!!errors.password} helperText={errors.password?.message} />
          <TextField label="Role" select fullWidth {...reg('role')} defaultValue="ADMIN">
            <MenuItem value="ADMIN">Admin</MenuItem>
            <MenuItem value="USER">User</MenuItem>
          </TextField>
          <Button type="submit" variant="contained" size="large" fullWidth disabled={isLoading}>
            {isLoading ? <CircularProgress size={22} color="inherit" /> : 'Create Account'}
          </Button>
        </Box>
        <Box sx={{ textAlign: 'center', mt: 2 }}>
          <Typography variant="body2" color="text.secondary">
            Already have an account?{' '}
            <Link component={RouterLink} to="/login" fontWeight={600}>Sign In</Link>
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
}
