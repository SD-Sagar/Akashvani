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
  if (req.method !== 'DELETE') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const currentUserId = await getAuthUserId(req);
  if (!currentUserId) {
    return res.status(401).json({ message: 'Not authorized' });
  }

  const { messageId } = req.query;
  if (!messageId) {
    return res.status(400).json({ message: 'Message ID is required' });
  }

  const { error } = await supabase
    .from('messages')
    .delete()
    .eq('id', messageId)
    .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`);

  if (error) {
    return res.status(500).json({ message: 'Failed to delete message' });
  }

  return res.status(200).json({ messageId });
}
