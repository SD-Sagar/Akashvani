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

  if (error) {
    return res.status(500).json({ message: 'Failed to save encryption keys' });
  }

  return res.status(200).json({ user: formatUser(updated) });
}
