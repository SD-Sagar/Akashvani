import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';
import API_BASE_URL from '../config';
import {
  generateAndWrapKeys,
  unwrapAndStorePrivateKey,
  clearStoredPrivateKey,
} from '../utils/crypto';
import { uploadToCloudinary } from '../utils/cloudinary';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  axios.defaults.withCredentials = true;

  const fetchMe = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/api/auth/me`);
      setUser(res.data.user || res.data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMe();
  }, []);

  const login = async (email, password) => {
    const res = await axios.post(`${API_BASE_URL}/api/auth/login`, { email, password });
    const loggedInUser = res.data.user || res.data;

    if (loggedInUser.encryptedPrivateKey && loggedInUser.keySalt && loggedInUser.keyIv) {
      await unwrapAndStorePrivateKey(
        password,
        loggedInUser.encryptedPrivateKey,
        loggedInUser.keySalt,
        loggedInUser.keyIv
      );
    } else {
      // Backfill E2EE keys for existing users
      const keys = await generateAndWrapKeys(password);
      await axios.put(`${API_BASE_URL}/api/auth/keys`, keys);
      loggedInUser.publicKey = keys.publicKey;
    }

    setUser(loggedInUser);
  };

  const register = async (formData) => {
    let payload = formData;
    if (formData instanceof FormData) {
      const username = formData.get('username');
      const email = formData.get('email');
      const password = formData.get('password');
      const avatarFile = formData.get('avatar');

      let avatarUrl = '';
      if (avatarFile && avatarFile instanceof File && avatarFile.size > 0) {
        avatarUrl = await uploadToCloudinary(avatarFile, {
          folder: 'akashvani_avatars',
          publicUpload: true,
          resourceType: 'image',
        });
      }

      const keys = await generateAndWrapKeys(password);
      payload = { username, email, password, avatarUrl, ...keys };
    }

    const res = await axios.post(`${API_BASE_URL}/api/auth/register`, payload);
    setUser(res.data.user || res.data);
  };

  const logout = async () => {
    try {
      await axios.post(`${API_BASE_URL}/api/auth/logout`);
    } catch (err) {
      console.error('Logout error', err);
    } finally {
      clearStoredPrivateKey();
      setUser(null);
    }
  };

  const updateAvatarState = (newAvatarUrl) => {
    setUser((prev) => ({ ...prev, avatarUrl: newAvatarUrl }));
  };

  const removeFriendState = (friendId) => {
    setUser((prev) => ({
      ...prev,
      friends: prev.friends.filter((f) => f._id !== friendId),
    }));
  };

  const updateFriends = (friend) => {
    setUser((prev) => ({
      ...prev,
      friends: [...prev.friends, friend],
    }));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        updateFriends,
        updateAvatarState,
        removeFriendState,
        fetchMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
