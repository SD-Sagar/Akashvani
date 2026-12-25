import { createClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';

const supabase = createClient(
  process.env.SUPABASE_URL || '',
  process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  { auth: { persistSession: false, autoRefreshToken: false } }
);

async function getAuthUserId(req) {
  const cookieHeader = req.headers?.cookie || '';
  const tokenPart = cookieHeader.split(';').map((p) => p.trim()).find((p) => p.startsWith('token='));
  if (!tokenPart) return null;
  const token = decodeURIComponent(tokenPart.slice(6));
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    return decoded.userId || null;
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  const currentUserId = await getAuthUserId(req);
  if (!currentUserId) {
    return res.status(401).json({ message: 'Not authorized' });
  }

  const { userId } = req.query;
  if (!userId) {
    return res.status(400).json({ message: 'User ID is required' });
  }

  if (req.method === 'GET') {
    const limit = Math.min(parseInt(req.query.limit || '50', 10), 100);
    const before = req.query.before;

    let query = supabase
      .from('messages')
      .select('id, sender_id, receiver_id, content, is_encrypted, iv, message_type, reply_to, reactions, is_read, created_at')
      .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${userId}),and(sender_id.eq.${userId},receiver_id.eq.${currentUserId})`)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (before) {
      query = query.lt('created_at', before);
    }

    const { data, error } = await query;
    if (error) {
      console.error('Get messages error:', error);
      return res.status(500).json({ message: 'Failed to load messages' });
    }

    const formatted = (data || []).reverse().map((m) => ({
      _id: m.id,
      id: m.id,
      senderId: { _id: m.sender_id, id: m.sender_id },
      receiverId: m.receiver_id,
      content: m.content,
      isEncrypted: m.is_encrypted,
      iv: m.iv,
      messageType: m.message_type,
      replyTo: m.reply_to || null,
      reactions: m.reactions || [],
      isRead: m.is_read,
      timestamp: m.created_at,
      createdAt: m.created_at,
    }));

    return res.status(200).json(formatted);
  }

  if (req.method === 'DELETE') {
    const { error } = await supabase
      .from('messages')
      .delete()
      .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${userId}),and(sender_id.eq.${userId},receiver_id.eq.${currentUserId})`);

    if (error) {
      return res.status(500).json({ message: 'Failed to clear chat history' });
    }
    return res.status(200).json({ message: 'Chat history cleared' });
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
