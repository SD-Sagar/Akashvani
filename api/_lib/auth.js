import jwt from 'jsonwebtoken';
import { supabase } from './supabase.js';

export function parseCookies(req) {
  const cookieHeader = req.headers?.cookie || '';
  const cookies = {};
  cookieHeader.split(';').forEach((part) => {
    const [key, ...val] = part.trim().split('=');
    if (key) cookies[key] = decodeURIComponent(val.join('='));
  });
  return cookies;
}

export function setTokenCookie(res, userId) {
  const token = jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '30d' });
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  const cookieParts = [
    `token=${token}`,
    'HttpOnly',
    'Path=/',
    `Max-Age=${30 * 24 * 60 * 60}`,
    isProd ? 'SameSite=None; Secure' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', cookieParts.join('; '));
  return token;
}

export function clearTokenCookie(res) {
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  const cookieParts = [
    'token=',
    'HttpOnly',
    'Path=/',
    'Max-Age=0',
    isProd ? 'SameSite=None; Secure' : 'SameSite=Lax',
  ];
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

export async function authenticateRequest(req) {
  const cookies = parseCookies(req);
  const token = cookies.token;
  if (!token) return null;

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const { data: user, error } = await supabase
      .from('users')
      .select('id, username, email, unique_id, avatar_url, public_key, encrypted_private_key, key_salt, key_iv')
      .eq('id', decoded.userId)
      .single();

    if (error || !user) return null;
    return user;
  } catch {
    return null;
  }
}

export function formatUser(user) {
  return {
    _id: user.id,
    id: user.id,
    username: user.username,
    email: user.email,
    uniqueId: user.unique_id,
    avatarUrl: user.avatar_url || '',
    publicKey: user.public_key || null,
    encryptedPrivateKey: user.encrypted_private_key || null,
    keySalt: user.key_salt || null,
    keyIv: user.key_iv || null,
  };
}
