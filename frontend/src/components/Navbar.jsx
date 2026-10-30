import React, { useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';

const Navbar = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <nav className="bg-bg-card border-b border-border-color py-4 sticky top-0 z-50 shadow-sm">
      <div className="max-w-7xl mx-auto flex justify-between items-center px-6 lg:px-8">
        <Link to="/" className="text-2xl font-bold tracking-tight text-white hover:text-slate-200 transition-colors">
          Auction<span className="text-primary">Hub</span>
        </Link>
        <div className="flex items-center gap-6">
           <Link to="/auctions" className="text-slate-300 font-medium hover:text-primary transition-colors duration-300">Live Auctions</Link>
           {user ? (
             <>
               <Link to="/dashboard" className="text-slate-300 font-medium hover:text-primary transition-colors duration-300">Dashboard</Link>
               {user.isAdmin && <Link to="/admin" className="text-slate-300 font-medium hover:text-primary transition-colors duration-300">Admin</Link>}
               <span className="text-slate-400 font-medium hidden sm:inline-block">Hi, {user.name}</span>
               <button onClick={handleLogout} className="btn-secondary text-sm px-4">Logout</button>
             </>
           ) : (
             <>
               <Link to="/login" className="text-slate-300 font-medium hover:text-primary transition-colors duration-300">Login</Link>
               <Link to="/register" className="btn-primary text-sm px-5">Register</Link>
             </>
           )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
