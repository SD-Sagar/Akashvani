import { supabase } from '../../_lib/supabase.js';
import { authenticateRequest } from '../../_lib/auth.js';

export default async function handler(req, res) {
  const user = await authenticateRequest(req);
  if (!user) {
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
      .or(`and(sender_id.eq.${user.id},receiver_id.eq.${userId}),and(sender_id.eq.${userId},receiver_id.eq.${user.id})`)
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
      senderId: m.sender ? { _id: m.sender.id, id: m.sender.id, username: m.sender.username, avatarUrl: m.sender.avatar_url || '' } : m.sender_id,
      receiverId: m.receiver_id,
      content: m.content,
      isEncrypted: m.is_encrypted,
      iv: m.iv,
      messageType: m.message_type,
      replyTo: m.reply ? {
        _id: m.reply.id,
        id: m.reply.id,
        content: m.reply.content,
        isEncrypted: m.reply.is_encrypted,
        iv: m.reply.iv,
        messageType: m.reply.message_type,
      } : null,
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
      .or(`and(sender_id.eq.${user.id},receiver_id.eq.${userId}),and(sender_id.eq.${userId},receiver_id.eq.${user.id})`);

    if (error) {
      return res.status(500).json({ message: 'Failed to clear chat history' });
    }
    return res.status(200).json({ message: 'Chat history cleared' });
  }

  return res.status(405).json({ message: 'Method not allowed' });
}
