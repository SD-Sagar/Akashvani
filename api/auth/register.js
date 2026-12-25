import bcrypt from 'bcryptjs';
import { nanoid } from 'nanoid';
import { supabase } from '../_lib/supabase.js';
import { setTokenCookie, formatUser } from '../_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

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
    const uniqueId = nanoid(8).toUpperCase();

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
    return res.status(201).json({
      user: { ...formatUser(newUser), friends: [] },
    });
  } catch (err) {
    console.error('Register exception:', err);
    return res.status(500).json({ message: 'Server error' });
  }
}
