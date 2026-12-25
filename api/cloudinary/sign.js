import { v2 as cloudinary } from 'cloudinary';
import { authenticateRequest } from '../_lib/auth.js';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  // Allow signing for avatars during registration or authenticated uploads
  const { folder = 'akashvani', publicUpload = false } = req.body || {};
  if (!publicUpload) {
    const user = await authenticateRequest(req);
    if (!user) {
      return res.status(401).json({ message: 'Not authorized' });
    }
  }

  const timestamp = Math.round(Date.now() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    process.env.CLOUDINARY_API_SECRET
  );

  return res.status(200).json({
    timestamp,
    signature,
    folder,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
  });
}
