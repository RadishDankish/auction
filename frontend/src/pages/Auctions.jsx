import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { SERVER_URL } from '../config';
import Countdown from '../components/Countdown';
import { Clock, TrendingUp, Search } from 'lucide-react';

const Auctions = () => {
  const [auctions, setAuctions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [keyword, setKeyword] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('live');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/categories').then(res => setCategories(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (status) params.append('status', status);
        if (keyword) params.append('keyword', keyword);
        if (category) params.append('category', category);
        const res = await api.get(`/auctions?${params.toString()}`);
        setAuctions(res.data);
      } catch (err) {
        console.error('Error fetching auctions:', err);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [keyword, category, status]);

  if (loading && auctions.length === 0) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-gray-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-4xl font-extrabold text-gray-900 mb-8 text-center tracking-tight">
          Browse Auctions
        </h1>

        {/* Filters */}
        <div className="bg-white rounded-2xl shadow-md p-6 mb-10 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="relative">
            <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Search items..."
              className="w-full pl-12 pr-4 py-3 rounded-xl bg-gray-50 border border-gray-200 focus:border-indigo-500 focus:ring-indigo-500"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full py-3 px-4 rounded-xl bg-gray-50 border border-gray-200 focus:border-indigo-500 focus:ring-indigo-500"
          >
            <option value="">All Categories</option>
            {categories.map(c => (
              <option key={c._id} value={c._id}>{c.name}</option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full py-3 px-4 rounded-xl bg-gray-50 border border-gray-200 focus:border-indigo-500 focus:ring-indigo-500"
          >
            <option value="">All Statuses</option>
            <option value="live">Live</option>
            <option value="scheduled">Upcoming</option>
            <option value="ended">Ended</option>
          </select>
        </div>

        {auctions.length === 0 ? (
          <div className="text-center text-gray-500 py-12">
            <p className="text-xl">No auctions match your filters.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {auctions.map((auction) => {
              const isLive = auction.status === 'live';
              const isEnded = auction.status === 'ended' || auction.status === 'cancelled';
              return (
                <div
                  key={auction._id}
                  className="bg-white rounded-2xl shadow-xl overflow-hidden transform transition duration-300 hover:scale-105 border border-gray-100"
                >
                  <div className="relative h-48">
                    <img
                      src={auction.item?.images?.[0] ? `${SERVER_URL}/${auction.item.images[0].replace(/\\/g, '/')}` : "https://via.placeholder.com/400x300?text=No+Image"}
                      alt={auction.item?.title || 'Auction Item'}
                      className="w-full h-full object-cover"
                      onError={(e) => { e.currentTarget.src = "https://via.placeholder.com/400x300?text=No+Image"; }}
                    />
                    {isLive && (
                      <div className="absolute top-4 right-4 bg-red-500 text-white px-3 py-1 rounded-full text-xs font-bold animate-pulse">
                        LIVE
                      </div>
                    )}
                    {!isLive && !isEnded && (
                      <div className="absolute top-4 right-4 bg-yellow-500 text-white px-3 py-1 rounded-full text-xs font-bold">
                        UPCOMING
                      </div>
                    )}
                    {isEnded && (
                      <div className="absolute top-4 right-4 bg-gray-800 text-white px-3 py-1 rounded-full text-xs font-bold uppercase">
                        {auction.status}
                      </div>
                    )}
                  </div>
                  <div className="p-6">
                    <h3 className="text-2xl font-bold text-gray-900 mb-1 truncate">
                      {auction.item?.title || 'Unknown Item'}
                    </h3>
                    <p className="text-xs text-gray-400 mb-4">{auction.item?.category?.name}</p>
                    <div className="space-y-3 mb-6">
                      <div className="flex items-center text-gray-600">
                        <TrendingUp className="w-5 h-5 mr-2 text-green-500" />
                        <span className="font-semibold text-lg">${auction.currentBid}</span>
                        <span className="text-sm text-gray-400 ml-2">({auction.bidsCount} bids)</span>
                      </div>
                      <div className="flex items-center text-gray-500 text-sm">
                        <Clock className="w-4 h-4 mr-2 text-indigo-400" />
                        {isEnded
                          ? <span>{new Date(auction.endTime).toLocaleString()}</span>
                          : isLive
                            ? <span>Ends in <Countdown endTime={auction.endTime} /></span>
                            : <span>Starts {new Date(auction.startTime).toLocaleString()}</span>}
                      </div>
                    </div>
                    <Link
                      to={`/auctions/${auction._id}`}
                      className="block w-full text-center bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl transition duration-200"
                    >
                      View Details & Bid
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Auctions;
