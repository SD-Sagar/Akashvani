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

  const { action } = req.query;

  if (action === 'add') {
    const { uniqueId } = req.body;
    if (!uniqueId) return res.status(400).json({ message: 'Unique ID is required' });

    const { data: friend, error } = await supabase
      .from('users')
      .select('id, username, email, unique_id, avatar_url, public_key')
      .eq('unique_id', uniqueId.trim().toUpperCase())
      .maybeSingle();

    if (error || !friend) return res.status(404).json({ message: 'User not found with that Unique ID' });
    if (friend.id === user.id) return res.status(400).json({ message: 'You cannot add yourself as a friend' });

    const { data: existing } = await supabase
      .from('friends')
      .select('user_id')
      .eq('user_id', user.id)
      .eq('friend_id', friend.id)
      .maybeSingle();

    if (existing) return res.status(400).json({ message: 'User is already in your friends list' });

    const { error: insertError } = await supabase.from('friends').insert([
      { user_id: user.id, friend_id: friend.id },
      { user_id: friend.id, friend_id: user.id },
    ]);

    if (insertError) return res.status(500).json({ message: 'Failed to add friend' });

    return res.status(200).json({
      friend: {
        _id: friend.id,
        id: friend.id,
        username: friend.username,
        email: friend.email,
        uniqueId: friend.unique_id,
        avatarUrl: friend.avatar_url || '',
        publicKey: friend.public_key || null,
      },
    });
  }

  if (action === 'remove') {
    const { friendId } = req.body;
    if (!friendId) return res.status(400).json({ message: 'Friend ID is required' });

    await supabase
      .from('friends')
      .delete()
      .or(`and(user_id.eq.${user.id},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${user.id})`);

    return res.status(200).json({ message: 'Friend removed successfully' });
  }

  return res.status(404).json({ message: 'Action not found' });
}

