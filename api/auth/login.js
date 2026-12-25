import bcrypt from 'bcryptjs';
import { supabase } from '../_lib/supabase.js';
import { setTokenCookie, formatUser } from '../_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const { data: user, error } = await supabase
      .from('users')
      .select('id, username, email, password, unique_id, avatar_url, public_key, encrypted_private_key, key_salt, key_iv')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (error || !user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Fetch friends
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

    setTokenCookie(res, user.id);
    return res.status(200).json({
      user: { ...formatUser(user), friends },
    });
  } catch (err) {
    console.error('Login exception:', err);
    return res.status(500).json({ message: 'Server error' });
  }
}
