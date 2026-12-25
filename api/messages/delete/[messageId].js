import { supabase } from '../../_lib/supabase.js';
import { authenticateRequest } from '../../_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'DELETE') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await authenticateRequest(req);
  if (!user) {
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
    .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`);

  if (error) {
    return res.status(500).json({ message: 'Failed to delete message' });
  }

  return res.status(200).json({ messageId });
}
