import { supabase } from '../_lib/supabase.js';
import { authenticateRequest, formatUser } from '../_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await authenticateRequest(req);
  if (!user) {
    return res.status(401).json({ message: 'Not authorized' });
  }

  const { data: friendRows } = await supabase
    .from('friends')
    .select('friend_id, friend:users!friends_friend_id_fkey(id, username, email, unique_id, avatar_url, public_key)')
    .eq('user_id', user.id);

  const friends = (friendRows || [])
    .map((row) => row.friend)
    .filter(Boolean)
    .map((f) => ({
      _id: f.id,
      id: f.id,
      username: f.username,
      email: f.email,
      uniqueId: f.unique_id,
      avatarUrl: f.avatar_url || '',
      publicKey: f.public_key || null,
    }));

  return res.status(200).json({
    user: { ...formatUser(user), friends },
  });
}
