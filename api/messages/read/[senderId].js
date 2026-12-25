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
  if (req.method !== 'PUT') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const currentUserId = await getAuthUserId(req);
  if (!currentUserId) {
    return res.status(401).json({ message: 'Not authorized' });
  }

  const { senderId } = req.query;
  if (!senderId) {
    return res.status(400).json({ message: 'Sender ID is required' });
  }

  const { error } = await supabase
    .from('messages')
    .update({ is_read: true })
    .eq('sender_id', senderId)
    .eq('receiver_id', currentUserId)
    .eq('is_read', false);

  if (error) {
    return res.status(500).json({ message: 'Failed to mark messages as read' });
  }

  return res.status(200).json({ message: 'Marked as read' });
}
