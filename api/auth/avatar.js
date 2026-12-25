import { supabase } from '../_lib/supabase.js';
import { authenticateRequest, formatUser } from '../_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'PUT') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const user = await authenticateRequest(req);
  if (!user) {
    return res.status(401).json({ message: 'Not authorized' });
  }

  const { avatarUrl } = req.body;
  if (!avatarUrl) {
    return res.status(400).json({ message: 'avatarUrl is required' });
  }

  const { data: updated, error } = await supabase
    .from('users')
    .update({ avatar_url: avatarUrl, updated_at: new Date().toISOString() })
    .eq('id', user.id)
    .select('id, username, email, unique_id, avatar_url, public_key, encrypted_private_key, key_salt, key_iv')
    .single();

  if (error) {
    return res.status(500).json({ message: 'Failed to update avatar' });
  }

  return res.status(200).json({ user: formatUser(updated) });
}
