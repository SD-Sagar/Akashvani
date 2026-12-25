import { supabase } from '../_lib/supabase.js';
import { authenticateRequest } from '../_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await authenticateRequest(req);
  if (!user) {
    return res.status(401).json({ message: 'Not authorized' });
  }

  const { friendId } = req.body;
  if (!friendId) {
    return res.status(400).json({ message: 'Friend ID is required' });
  }

  await supabase
    .from('friends')
    .delete()
    .or(`and(user_id.eq.${user.id},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${user.id})`);

  return res.status(200).json({ message: 'Friend removed successfully' });
}
