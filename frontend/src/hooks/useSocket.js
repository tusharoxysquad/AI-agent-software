import { useEffect, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useDispatch } from 'react-redux';
import { baseApi } from '../store/api/baseApi';

let socket = null;

export function useSocket() {
  const dispatch = useDispatch();
  const socketRef = useRef(null);

  useEffect(() => {
    const url = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    if (!socket) {
      socket = io(url, { transports: ['websocket', 'polling'] });
    }
    socketRef.current = socket;

    socket.on('dashboard:update', () => {
      dispatch(baseApi.util.invalidateTags(['Campaign', 'Call']));
    });

    return () => {
      socket.off('dashboard:update');
    };
  }, [dispatch]);

  const joinCampaign = useCallback((campaignId) => {
    socketRef.current?.emit('join:campaign', campaignId);
  }, []);

  const leaveCampaign = useCallback((campaignId) => {
    socketRef.current?.emit('leave:campaign', campaignId);
  }, []);

  const onCallUpdate = useCallback((handler) => {
    socketRef.current?.on('call:update', handler);
    return () => socketRef.current?.off('call:update', handler);
  }, []);

  const onCampaignStats = useCallback((handler) => {
    socketRef.current?.on('campaign:stats', handler);
    return () => socketRef.current?.off('campaign:stats', handler);
  }, []);

  const onTranscript = useCallback((callId, handler) => {
    socketRef.current?.on(`transcript:${callId}`, handler);
    return () => socketRef.current?.off(`transcript:${callId}`, handler);
  }, []);

  return { socket: socketRef.current, joinCampaign, leaveCampaign, onCallUpdate, onCampaignStats, onTranscript };
}
