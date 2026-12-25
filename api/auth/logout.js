import { clearTokenCookie } from '../_lib/auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }
  clearTokenCookie(res);
  return res.status(200).json({ message: 'Logged out successfully' });
}
