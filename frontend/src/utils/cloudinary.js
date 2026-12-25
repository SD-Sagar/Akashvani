import axios from 'axios';
import API_BASE_URL from '../config';

export async function uploadToCloudinary(file, { folder = 'akashvani', publicUpload = false, resourceType = 'auto' } = {}) {
  const { data: signData } = await axios.post(
    `${API_BASE_URL}/api/cloudinary/sign`,
    { folder, publicUpload },
    { withCredentials: true }
  );

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', signData.apiKey);
  formData.append('timestamp', signData.timestamp);
  formData.append('signature', signData.signature);
  formData.append('folder', signData.folder);

  const uploadRes = await axios.post(
    `https://api.cloudinary.com/v1_1/${signData.cloudName}/${resourceType}/upload`,
    formData,
    { withCredentials: false }
  );

  return uploadRes.data.secure_url;
}
