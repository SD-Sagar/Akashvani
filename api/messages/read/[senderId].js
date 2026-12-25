import { supabase } from '../../_lib/supabase.js';
import { authenticateRequest } from '../../_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'PUT') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await authenticateRequest(req);
  if (!user) {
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
    .eq('receiver_id', user.id)
    .eq('is_read', false);

  if (error) {
    return res.status(500).json({ message: 'Failed to mark messages as read' });
  }

  return res.status(200).json({ message: 'Marked as read' });
}
