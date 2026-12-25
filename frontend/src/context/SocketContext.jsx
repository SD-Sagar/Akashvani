import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useAuth } from './AuthContext';
import { supabase } from '../utils/supabaseClient';
import API_BASE_URL from '../config';

const SocketContext = createContext();

export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const { user } = useAuth();
  const listenersRef = useRef(new Map());

  const emitLocal = (event, payload) => {
    const handlers = listenersRef.current.get(event);
    if (handlers) {
      handlers.forEach((fn) => fn(payload));
    }
  };

  useEffect(() => {
    if (!user || !supabase) {
      setSocket(null);
      setOnlineUsers(new Set());
      return;
    }

    const userId = user._id || user.id;

    // 1. Presence channel for online/offline status
    const presenceChannel = supabase.channel('akashvani-presence', {
      config: { presence: { key: userId } },
    });

    presenceChannel
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState();
        const onlineIds = Object.keys(state);
        setOnlineUsers(new Set(onlineIds));
        emitLocal('initial_status', onlineIds);
      })
      .on('presence', { event: 'join' }, ({ key }) => {
        setOnlineUsers((prev) => new Set(prev).add(key));
        emitLocal('user_status', { userId: key, status: 'online' });
      })
      .on('presence', { event: 'leave' }, ({ key }) => {
        setOnlineUsers((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
        emitLocal('user_status', { userId: key, status: 'offline' });
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({ user_id: userId, online_at: new Date().toISOString() });
        }
      });

    // 2. Broadcast channel for ephemeral events (typing, clear_history, friend_added)
    const userChannel = supabase.channel(`user_${userId}`);
    userChannel
      .on('broadcast', { event: 'typing_status' }, ({ payload }) => emitLocal('typing_status', payload))
      .on('broadcast', { event: 'history_cleared' }, ({ payload }) => emitLocal('history_cleared', payload))
      .on('broadcast', { event: 'friend_added' }, ({ payload }) => emitLocal('friend_added', payload))
      .subscribe();

    const formatRealtimeMsg = (m) => ({
      _id: m.id,
      id: m.id,
      senderId: { _id: m.sender_id, id: m.sender_id },
      receiverId: m.receiver_id,
      content: m.content,
      isEncrypted: m.is_encrypted,
      iv: m.iv,
      messageType: m.message_type,
      replyTo: m.reply_to,
      reactions: m.reactions || [],
      isRead: m.is_read,
      timestamp: m.created_at,
      createdAt: m.created_at,
    });

    // 3. Filtered Postgres Changes — users ONLY receive their own messages (no 3rd-party leakage)
    const dbChannel = supabase
      .channel(`messages_${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `receiver_id=eq.${userId}` },
        (payload) => emitLocal('receive_message', formatRealtimeMsg(payload.new))
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `sender_id=eq.${userId}` },
        (payload) => emitLocal('receive_message', formatRealtimeMsg(payload.new))
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages', filter: `receiver_id=eq.${userId}` },
        (payload) => {
          const m = payload.new;
          emitLocal('reaction_updated', { messageId: m.id, reactions: m.reactions || [] });
          if (m.is_read) emitLocal('message_read', { messageId: m.id });
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages', filter: `sender_id=eq.${userId}` },
        (payload) => {
          const m = payload.new;
          emitLocal('reaction_updated', { messageId: m.id, reactions: m.reactions || [] });
          if (m.is_read) emitLocal('message_read', { messageId: m.id });
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'messages' },
        (payload) => {
          if (payload.old?.id) {
            emitLocal('message_deleted', { messageId: payload.old.id });
          }
        }
      )
      .subscribe();

    const sendBroadcast = async (receiverId, event, payload) => {
      try {
        const target = supabase.channel(`user_${receiverId}`);
        if (typeof target.httpSend === 'function') {
          await target.httpSend(event, payload);
        } else {
          await target.send({ type: 'broadcast', event, payload });
        }
      } catch (err) {
        console.error('Broadcast error:', err);
      }
    };

    // Socket-compatible adapter
    const adapter = {
      on: (event, fn) => {
        if (!listenersRef.current.has(event)) {
          listenersRef.current.set(event, new Set());
        }
        listenersRef.current.get(event).add(fn);
      },
      off: (event, fn) => {
        if (fn) {
          listenersRef.current.get(event)?.delete(fn);
        } else {
          listenersRef.current.delete(event);
        }
      },
      emit: async (event, data) => {
        if (event === 'typing' && data?.receiverId) {
          await sendBroadcast(data.receiverId, 'typing_status', { userId, isTyping: true });
        } else if (event === 'stop_typing' && data?.receiverId) {
          await sendBroadcast(data.receiverId, 'typing_status', { userId, isTyping: false });
        } else if (event === 'friend_added' && data?.receiverId) {
          await sendBroadcast(data.receiverId, 'friend_added', data.friendData);
        } else if (event === 'clear_history' && data?.receiverId) {
          await sendBroadcast(data.receiverId, 'history_cleared', { senderId: userId });
        } else if (event === 'private_message') {
          await axios.post(`${API_BASE_URL}/api/messages/send`, data);
        } else if (event === 'delete_message' && data?.messageId) {
          await axios.delete(`${API_BASE_URL}/api/messages/delete/${data.messageId}`);
        } else if (event === 'react_message' && data?.messageId) {
          await axios.post(`${API_BASE_URL}/api/messages/react`, {
            messageId: data.messageId,
            emoji: data.emoji,
          });
        } else if (event === 'mark_all_read' && data?.senderId) {
          await axios.put(`${API_BASE_URL}/api/messages/read/${data.senderId}`);
          emitLocal('all_read', { receiverId: userId });
        }
      },
    };

    setSocket(adapter);

    return () => {
      supabase.removeChannel(presenceChannel);
      supabase.removeChannel(userChannel);
      supabase.removeChannel(dbChannel);
    };
  }, [user?._id]);

  return (
    <SocketContext.Provider value={{ socket, onlineUsers }}>
      {children}
    </SocketContext.Provider>
  );
};
