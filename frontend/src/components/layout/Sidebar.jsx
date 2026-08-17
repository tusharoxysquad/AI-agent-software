import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText,
  Box, Typography, Divider, useTheme, useMediaQuery,
} from '@mui/material';
import {
  Dashboard, Campaign, Contacts, Phone, BarChart,
  Settings, SmartToy, Close,
} from '@mui/icons-material';
import { useSelector, useDispatch } from 'react-redux';
import { setSidebarOpen } from '../../store/slices/uiSlice';

const NAV_ITEMS = [
  { label: 'Dashboard', icon: <Dashboard />, path: '/' },
  { label: 'Campaigns', icon: <Campaign />, path: '/campaigns' },
  { label: 'Contacts', icon: <Contacts />, path: '/contacts' },
  { label: 'Calls', icon: <Phone />, path: '/calls' },
  { label: 'Analytics', icon: <BarChart />, path: '/analytics' },
  { label: 'Agent Test', icon: <SmartToy />, path: '/agent-test' },
  { label: 'Settings', icon: <Settings />, path: '/settings' },
];

export default function Sidebar({ width }) {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const sidebarOpen = useSelector((s) => s.ui.sidebarOpen);

  const content = (
    <Box sx={{ width, display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Box sx={{ p: 2.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SmartToy sx={{ color: 'primary.main', fontSize: 28 }} />
          <Typography variant="h6" fontWeight={700} color="primary.main">
            VoiceAI
          </Typography>
        </Box>
        {isMobile && (
          <Close sx={{ cursor: 'pointer' }} onClick={() => dispatch(setSidebarOpen(false))} />
        )}
      </Box>
      <Divider />
      <List sx={{ flexGrow: 1, pt: 1 }}>
        {NAV_ITEMS.map(({ label, icon, path }) => {
          const active = path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);
          return (
            <ListItem key={path} disablePadding sx={{ mb: 0.5, px: 1 }}>
              <ListItemButton
                onClick={() => { navigate(path); if (isMobile) dispatch(setSidebarOpen(false)); }}
                selected={active}
                sx={{
                  borderRadius: 2,
                  '&.Mui-selected': {
                    bgcolor: 'primary.main',
                    color: 'white',
                    '& .MuiListItemIcon-root': { color: 'white' },
                    '&:hover': { bgcolor: 'primary.dark' },
                  },
                }}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>{icon}</ListItemIcon>
                <ListItemText primary={label} primaryTypographyProps={{ fontWeight: active ? 600 : 400, fontSize: 14 }} />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
      <Divider />
      <Box sx={{ p: 2, textAlign: 'center' }}>
        <Typography variant="caption" color="text.secondary">AI Calling Platform v1.0</Typography>
      </Box>
    </Box>
  );

  if (isMobile) {
    return (
      <Drawer open={sidebarOpen} onClose={() => dispatch(setSidebarOpen(false))} variant="temporary" sx={{ '& .MuiDrawer-paper': { width } }}>
        {content}
      </Drawer>
    );
  }

  return (
    <Drawer
      variant="persistent"
      open={sidebarOpen}
      sx={{ width: sidebarOpen ? width : 0, flexShrink: 0, '& .MuiDrawer-paper': { width, boxSizing: 'border-box', borderRight: '1px solid', borderColor: 'divider' } }}
    >
      {content}
    </Drawer>
  );
}
