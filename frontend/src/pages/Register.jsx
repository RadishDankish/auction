import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';

const Register = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setError('');
      setLoading(true);
      await api.post('/users/register', { name, email, password });
      
      // The backend has processed initial registration and sent an OTP via email
      // We now need to redirect the user to the verification page
      navigate(`/verify?email=${encodeURIComponent(email)}&mode=register`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to register. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex justify-center items-center p-6 min-h-[calc(100vh-80px)]">
      <div className="card w-full max-w-md shadow-2xl animate-[slideUp_0.5s_ease-out_forwards]">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold mb-3 text-white tracking-tight">Create Account</h2>
          <p className="text-slate-400 text-lg">Join us to start bidding on exclusive items</p>
        </div>
        
        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          {error && <div className="text-red-500 text-sm text-center bg-red-500/10 p-3 rounded-lg border border-red-500/20">{error}</div>}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-slate-300 ml-1">Full Name</label>
            <input 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="John Doe"
              className="input-field"
              required 
            />
          </div>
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
            <label className="text-sm font-semibold text-slate-300 ml-1">Password</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="input-field"
              required 
            />
          </div>
          <button type="submit" className="btn-primary mt-2 py-3 text-lg" disabled={loading}>
             {loading ? 'Signing Up...' : 'Sign Up'}
          </button>
        </form>
        
        <div className="mt-8 text-center text-sm text-slate-400">
          <p>Already have an account? <Link to="/login" className="text-primary font-semibold hover:text-primary-light transition-colors ml-1">Sign in here</Link></p>
        </div>
      </div>
    </div>
  );
};

export default Register;
