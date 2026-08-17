import { createSlice } from '@reduxjs/toolkit';

const token = localStorage.getItem('token');
const user = (() => { try { return JSON.parse(localStorage.getItem('user')); } catch { return null; } })();

const authSlice = createSlice({
  name: 'auth',
  initialState: { token: token || null, user: user || null, isAuthenticated: !!token },
  reducers: {
    setCredentials(state, { payload }) {
      state.token = payload.token;
      state.user = payload.user;
      state.isAuthenticated = true;
      localStorage.setItem('token', payload.token);
      localStorage.setItem('user', JSON.stringify(payload.user));
    },
    logout(state) {
      state.token = null;
      state.user = null;
      state.isAuthenticated = false;
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    },
  },
});

export const { setCredentials, logout } = authSlice.actions;
export default authSlice.reducer;
