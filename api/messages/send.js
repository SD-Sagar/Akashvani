import webpush from 'web-push';
import { supabase } from '../_lib/supabase.js';
import { authenticateRequest } from '../_lib/auth.js';

if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:support@akashvani.app',
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  );
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await authenticateRequest(req);
  if (!user) {
    return res.status(401).json({ message: 'Not authorized' });
  }

  const {
    receiverId,
    content,
    isEncrypted = false,
    iv = null,
    messageType = 'text',
    replyTo = null,
  } = req.body;

  if (!receiverId || !content) {
    return res.status(400).json({ message: 'receiverId and content are required' });
  }

  const { data: inserted, error } = await supabase
    .from('messages')
    .insert({
      sender_id: user.id,
      receiver_id: receiverId,
      content,
      is_encrypted: isEncrypted,
      iv,
      message_type: messageType,
      reply_to: replyTo,
    })
    .select(`
      id,
      sender_id,
      receiver_id,
      content,
      is_encrypted,
      iv,
      message_type,
      reply_to,
      reactions,
      is_read,
      created_at,
      sender:users!messages_sender_id_fkey(id, username, avatar_url),
      reply:messages!messages_reply_to_fkey(id, content, is_encrypted, iv, message_type)
    `)
    .single();

  if (error) {
    console.error('Send message error:', error);
    return res.status(500).json({ message: 'Failed to send message' });
  }

  // Trigger Web Push Notification to receiver's devices (non-blocking)
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    try {
      const { data: subs } = await supabase
        .from('push_subscriptions')
        .select('endpoint, p256dh, auth')
        .eq('user_id', receiverId);

      if (subs && subs.length > 0) {
        const previewBody =
          messageType === 'image'
            ? 'Sent a photo'
            : messageType === 'audio'
              ? 'Sent a voice message'
              : isEncrypted
                ? 'New encrypted message'
                : content.slice(0, 80);

        const payload = JSON.stringify({
          title: user.username,
          body: previewBody,
          icon: user.avatar_url || '/favicon.svg',
          tag: `chat-${user.id}`,
          data: { senderId: user.id, url: '/' },
        });

        await Promise.allSettled(
          subs.map((sub) =>
            webpush.sendNotification(
              { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
              payload
            ).catch(async (err) => {
              if (err.statusCode === 410 || err.statusCode === 404) {
                await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
              }
            })
          )
        );
      }
    } catch (pushErr) {
      console.error('Push notification error:', pushErr);
    }
  }

  const formatted = {
    _id: inserted.id,
    id: inserted.id,
    senderId: inserted.sender
      ? {
          _id: inserted.sender.id,
          id: inserted.sender.id,
          username: inserted.sender.username,
          avatarUrl: inserted.sender.avatar_url || '',
        }
      : inserted.sender_id,
    receiverId: inserted.receiver_id,
    content: inserted.content,
    isEncrypted: inserted.is_encrypted,
    iv: inserted.iv,
    messageType: inserted.message_type,
    replyTo: inserted.reply
      ? {
          _id: inserted.reply.id,
          id: inserted.reply.id,
          content: inserted.reply.content,
          isEncrypted: inserted.reply.is_encrypted,
          iv: inserted.reply.iv,
          messageType: inserted.reply.message_type,
        }
      : null,
    reactions: inserted.reactions || [],
    isRead: inserted.is_read,
    timestamp: inserted.created_at,
    createdAt: inserted.created_at,
  };

  return res.status(201).json(formatted);
}
