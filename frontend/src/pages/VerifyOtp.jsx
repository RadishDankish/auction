import React, { useState, useContext, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import api from '../services/api';
import { AuthContext } from '../context/AuthContext';

const VerifyOtp = () => {
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useContext(AuthContext);

  // Extract email and mode (register or login) from query params
  const searchParams = new URLSearchParams(location.search);
  const email = searchParams.get('email');
  const mode = searchParams.get('mode'); // 'register' or 'login'

  useEffect(() => {
    if (!email || !mode) {
      navigate('/login'); // Redirect to login if accessed directly without params
    }
  }, [email, mode, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!otp || otp.length < 6) {
      setError('Please enter a valid 6-digit OTP.');
      return;
    }

    try {
      setError('');
      setLoading(true);
      
      const endpoint = mode === 'register' ? '/users/verify-email' : '/users/verify-login';
      const res = await api.post(endpoint, { email, otp });
      
      // On success, backend returns token and user info (id, name, email, isAdmin)
      const userData = res.data.user || {};
      login({ ...userData, id: userData.id || userData._id, _id: userData._id || userData.id }, res.data.token);
      
      alert(res.data.message || 'Verification successful!');
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or expired OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex justify-center items-center p-6 min-h-[calc(100vh-80px)]">
      <div className="card w-full max-w-md shadow-2xl animate-[slideUp_0.5s_ease-out_forwards]">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold mb-3 text-white tracking-tight">Verify Your Account</h2>
          <p className="text-slate-400 text-lg">
            We've sent a 6-digit verification code to <span className="text-white font-medium">{email}</span>.
          </p>
        </div>
        
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {error && <div className="text-red-500 text-sm text-center bg-red-500/10 p-3 rounded-lg border border-red-500/20">{error}</div>}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-slate-300 ml-1">One-Time Password (OTP)</label>
            <input 
              type="text" 
              maxLength="6"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} // Only allow numbers
              placeholder="123456"
              className="input-field text-center text-2xl tracking-[0.5em] font-mono"
              required 
            />
          </div>
          <button type="submit" className="btn-primary mt-2 py-3 text-lg" disabled={loading}>
            {loading ? 'Verifying...' : 'Verify & Continue'}
          </button>
        </form>
        
        <div className="mt-6 text-center text-sm text-slate-400">
          <p>Check your spam folder if you can't find the email.</p>
        </div>
      </div>
    </div>
  );
};

export default VerifyOtp;
