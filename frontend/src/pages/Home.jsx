import React from 'react';
import { Link } from 'react-router-dom';

const Home = () => {
  return (
    <div className="flex flex-col items-center py-16 px-6 max-w-7xl mx-auto w-full">
      <header className="text-center mb-20 md:mb-28 animate-[fadeIn_0.8s_ease-out_forwards]">
        <h1 className="text-5xl md:text-6xl font-extrabold mb-6 leading-tight tracking-tight text-white drop-shadow-sm">
          The Premier <span className="text-transparent bg-clip-text bg-gradient-to-br from-primary to-purple-500">Bidding</span> Platform
        </h1>
        <p className="text-xl md:text-2xl text-slate-400 max-w-2xl mx-auto mb-10 leading-relaxed font-light">
          Discover exclusive items, place your bids, and experience the thrill of the auction from anywhere in the world.
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
          <Link to="/register" className="btn-primary text-lg px-8 py-3 w-full sm:w-auto text-center">Start Bidding</Link>
          <Link to="/auctions" className="btn-secondary text-lg px-8 py-3 w-full sm:w-auto text-center">View Auctions</Link>
        </div>
      </header>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full max-w-6xl">
        <div className="card hover:-translate-y-2 hover:shadow-xl hover:shadow-primary/10 hover:border-primary/50 transition-all duration-300">
          <div className="h-12 w-12 bg-primary/20 rounded-xl flex items-center justify-center mb-6 text-primary">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
          </div>
          <h3 className="text-xl font-bold mb-3 text-white">Secure Bidding</h3>
          <p className="text-slate-400 leading-relaxed">Real-time updates and bank-level secure transactions for complete peace of mind.</p>
        </div>
        <div className="card hover:-translate-y-2 hover:shadow-xl hover:shadow-primary/10 hover:border-primary/50 transition-all duration-300">
           <div className="h-12 w-12 bg-purple-500/20 rounded-xl flex items-center justify-center mb-6 text-purple-400">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" /></svg>
          </div>
          <h3 className="text-xl font-bold mb-3 text-white">Exclusive Items</h3>
          <p className="text-slate-400 leading-relaxed">Curated selection of rare, authenticated, and high-value items added daily to our catalogs.</p>
        </div>
        <div className="card hover:-translate-y-2 hover:shadow-xl hover:shadow-primary/10 hover:border-primary/50 transition-all duration-300">
          <div className="h-12 w-12 bg-indigo-500/20 rounded-xl flex items-center justify-center mb-6 text-indigo-400">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" /></svg>
          </div>
          <h3 className="text-xl font-bold mb-3 text-white">Instant Alerts</h3>
          <p className="text-slate-400 leading-relaxed">Get notified immediately via push or email when you're outbid or an auction is ending.</p>
        </div>
      </section>
    </div>
  );
};

export default Home;
