import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setError('');
      setIsLoading(true);
      await api.post('/users/login', { email, password });
      
      // The backend expects OTP verification before logging the user in.
      // Redirect to verification screen
      navigate(`/verify?email=${encodeURIComponent(email)}&mode=login`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to login. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 flex justify-center items-center p-6 min-h-[calc(100vh-80px)]">
      <div className="card w-full max-w-md shadow-2xl animate-[slideUp_0.5s_ease-out_forwards]">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold mb-3 text-white tracking-tight">Welcome Back</h2>
          <p className="text-slate-400 text-lg">Sign in to your account to continue</p>
        </div>
        
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {error && <div className="text-red-500 text-sm text-center bg-red-500/10 p-3 rounded-lg border border-red-500/20">{error}</div>}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-slate-300 ml-1">Email Address</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="input-field"
              required 
            />
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-center ml-1">
              <label className="text-sm font-semibold text-slate-300">Password</label>
              <span className="text-xs font-medium text-slate-500">Forgot password? Contact support.</span>
            </div>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-field"
              required 
            />
          </div>
          <button type="submit" className="btn-primary mt-2 py-3 text-lg" disabled={isLoading}>
            {isLoading ? 'Signing In...' : 'Sign In'}
          </button>
        </form>
        
        <div className="mt-8 text-center text-sm text-slate-400">
          <p>Don't have an account? <Link to="/register" className="text-primary font-semibold hover:text-primary-light transition-colors ml-1">Register here</Link></p>
        </div>
      </div>
    </div>
  );
};

export default Login;
