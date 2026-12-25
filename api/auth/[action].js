import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { supabase } from '../_lib/supabase.js';
import { authenticateRequest, setTokenCookie, clearTokenCookie, formatUser } from '../_lib/auth.js';

export default async function handler(req, res) {
  const { action } = req.query;

  if (action === 'register' && req.method === 'POST') {
    try {
      const {
        username,
        email,
        password,
        avatarUrl = '',
        publicKey = null,
        encryptedPrivateKey = null,
        keySalt = null,
        keyIv = null,
      } = req.body;

      if (!username || !email || !password) {
        return res.status(400).json({ message: 'Username, email, and password are required' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const { data: existing } = await supabase
        .from('users')
        .select('id')
        .eq('email', normalizedEmail)
        .maybeSingle();

      if (existing) {
        return res.status(400).json({ message: 'User already exists with this email' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const uniqueId = crypto.randomBytes(4).toString('hex').toUpperCase();

      const { data: newUser, error } = await supabase
        .from('users')
        .insert({
          username: username.trim(),
          email: normalizedEmail,
          password: hashedPassword,
          unique_id: uniqueId,
          avatar_url: avatarUrl,
          public_key: publicKey,
          encrypted_private_key: encryptedPrivateKey,
          key_salt: keySalt,
          key_iv: keyIv,
        })
        .select('id, username, email, unique_id, avatar_url, public_key, encrypted_private_key, key_salt, key_iv')
        .single();

      if (error) {
        console.error('Register error:', error);
        return res.status(500).json({ message: 'Failed to register user' });
      }

      setTokenCookie(res, newUser.id);
      return res.status(201).json({ user: { ...formatUser(newUser), friends: [] } });
    } catch (err) {
      console.error('Register exception:', err);
      return res.status(500).json({ message: 'Server error' });
    }
  }

  if (action === 'login' && req.method === 'POST') {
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
      return res.status(200).json({ user: { ...formatUser(user), friends } });
    } catch (err) {
      console.error('Login exception:', err);
      return res.status(500).json({ message: 'Server error' });
    }
  }

  if (action === 'logout' && req.method === 'POST') {
    clearTokenCookie(res);
    return res.status(200).json({ message: 'Logged out successfully' });
  }

  if (action === 'me' && req.method === 'GET') {
    const user = await authenticateRequest(req);
    if (!user) return res.status(401).json({ message: 'Not authorized' });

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

    return res.status(200).json({ user: { ...formatUser(user), friends } });
  }

  if (action === 'keys' && req.method === 'PUT') {
    const user = await authenticateRequest(req);
    if (!user) return res.status(401).json({ message: 'Not authorized' });

    const { publicKey, encryptedPrivateKey, keySalt, keyIv } = req.body;
    if (!publicKey || !encryptedPrivateKey || !keySalt || !keyIv) {
      return res.status(400).json({ message: 'Missing encryption key fields' });
    }

    const { data: updated, error } = await supabase
      .from('users')
      .update({
        public_key: publicKey,
        encrypted_private_key: encryptedPrivateKey,
        key_salt: keySalt,
        key_iv: keyIv,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id)
      .select('id, username, email, unique_id, avatar_url, public_key, encrypted_private_key, key_salt, key_iv')
      .single();

    if (error) return res.status(500).json({ message: 'Failed to save encryption keys' });
    return res.status(200).json({ user: formatUser(updated) });
  }

  if (action === 'avatar' && req.method === 'PUT') {
    const user = await authenticateRequest(req);
    if (!user) return res.status(401).json({ message: 'Not authorized' });

    const { avatarUrl } = req.body;
    if (!avatarUrl) return res.status(400).json({ message: 'avatarUrl is required' });

    const { data: updated, error } = await supabase
      .from('users')
      .update({ avatar_url: avatarUrl, updated_at: new Date().toISOString() })
      .eq('id', user.id)
      .select('id, username, email, unique_id, avatar_url, public_key, encrypted_private_key, key_salt, key_iv')
      .single();

    if (error) return res.status(500).json({ message: 'Failed to update avatar' });
    return res.status(200).json({ user: formatUser(updated) });
  }

  if (action === 'reset-password' && req.method === 'POST') {
    const { email, newPassword } = req.body;
    if (!email || !newPassword) {
      return res.status(400).json({ message: 'Email and new password are required' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const { data: user, error } = await supabase
      .from('users')
      .select('id')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (error || !user) {
      return res.status(404).json({ message: 'No account found with that email' });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    const { error: updateError } = await supabase
      .from('users')
      .update({ password: hashedPassword, updated_at: new Date().toISOString() })
      .eq('id', user.id);

    if (updateError) {
      return res.status(500).json({ message: 'Failed to update password' });
    }

    return res.status(200).json({ message: 'Password updated! You can now log in.' });
  }

  return res.status(405).json({ message: 'Method or action not allowed' });
}
