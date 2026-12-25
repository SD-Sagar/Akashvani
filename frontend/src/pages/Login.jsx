import React, { useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import API_BASE_URL from '../config';
import Logo from '../components/Logo';
import Signature from '../components/Signature';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [isResetMode, setIsResetMode] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      if (isResetMode) {
        const res = await axios.post(`${API_BASE_URL}/api/auth/reset-password`, {
          email,
          newPassword,
        });
        setMessage(res.data.message || 'Password updated! You can now log in.');
        setIsResetMode(false);
        setPassword('');
        setNewPassword('');
      } else {
        await login(email, password);
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.message || (isResetMode ? 'Password reset failed' : 'Login failed'));
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-gradient-to-br from-[var(--background)] to-[var(--pane-bg)] p-4">
      <div className="glass p-8 md:p-10 rounded-3xl w-full max-w-md z-10 relative">
        <div className="flex flex-col items-center mb-10 md:mb-12">
          <Logo className="w-16 h-16 flex-col" />
        </div>
        <h2 className="text-3xl font-bold mb-6 mt-2 text-center tracking-tight">
          {isResetMode ? 'Reset Password' : 'Welcome Back'}
        </h2>
        {error && <p className="text-red-500 mb-4 text-center text-sm bg-red-500/10 py-2 rounded-lg">{error}</p>}
        {message && <p className="text-green-500 mb-4 text-center text-sm bg-green-500/10 py-2 rounded-lg">{message}</p>}
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium mb-2">Email</label>
            <input
              type="email"
              className="w-full p-3 rounded-xl bg-[var(--input-bg)] border border-[var(--pane-border)] focus:outline-none focus:ring-2 focus:ring-sagar-blue transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          {isResetMode ? (
            <div>
              <label className="block text-sm font-medium mb-2">New Password</label>
              <input
                type="password"
                className="w-full p-3 rounded-xl bg-[var(--input-bg)] border border-[var(--pane-border)] focus:outline-none focus:ring-2 focus:ring-sagar-blue transition-all"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium">Password</label>
                <button
                  type="button"
                  onClick={() => { setIsResetMode(true); setError(''); setMessage(''); }}
                  className="text-xs text-sagar-blue hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <input
                type="password"
                className="w-full p-3 rounded-xl bg-[var(--input-bg)] border border-[var(--pane-border)] focus:outline-none focus:ring-2 focus:ring-sagar-blue transition-all"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          )}
          <button
            type="submit"
            className="w-full bg-sagar-blue hover:bg-sagar-blue-hover text-white p-3 rounded-xl font-semibold transition-colors duration-300 shadow-lg shadow-sagar-blue/30"
          >
            {isResetMode ? 'Set New Password' : 'Login'}
          </button>
          {isResetMode && (
            <button
              type="button"
              onClick={() => { setIsResetMode(false); setError(''); setMessage(''); }}
              className="w-full text-sm text-center opacity-80 hover:underline"
            >
              Back to Login
            </button>
          )}
        </form>
        <p className="mt-6 text-center text-sm opacity-80">
          Don't have an account? <Link to="/register" className="text-sagar-blue font-semibold hover:underline">Register here</Link>
        </p>
        <Signature className="mt-6" />
      </div>
      
      {/* Decorative background elements */}
      <div className="absolute top-[-10%] right-[-5%] w-96 h-96 bg-sagar-blue/20 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-[-10%] left-[-5%] w-72 h-72 bg-purple-500/20 rounded-full blur-3xl pointer-events-none"></div>
    </div>
  );
};

export default Login;
