import { supabase } from '../_lib/supabase.js';
import { authenticateRequest } from '../_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await authenticateRequest(req);
  if (!user) {
    return res.status(401).json({ message: 'Not authorized' });
  }

  const { data, error } = await supabase
    .from('messages')
    .select('sender_id')
    .eq('receiver_id', user.id)
    .eq('is_read', false);

  if (error) {
    return res.status(500).json({ message: 'Failed to fetch unread counts' });
  }

  const counts = {};
  (data || []).forEach((row) => {
    counts[row.sender_id] = (counts[row.sender_id] || 0) + 1;
  });

  return res.status(200).json(counts);
}
