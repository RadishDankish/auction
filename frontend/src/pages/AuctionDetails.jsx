import { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import api from '../services/api';
import { API_URL, SERVER_URL } from '../config';
import { AuthContext } from '../context/AuthContext';
import Countdown from '../components/Countdown';
import { AlertCircle, Clock, Send, Info, User, CheckCircle, Heart, CreditCard, ShieldOff } from 'lucide-react';

const AuctionDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const [auction, setAuction] = useState(null);
  const [bids, setBids] = useState([]);
  const [bidAmount, setBidAmount] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState('');
  const [ended, setEnded] = useState(false);
  const [inWatchlist, setInWatchlist] = useState(false);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    let socket;
    let active = true;

    const fetchAuctionData = async () => {
      try {
        const [auctionRes, bidsRes] = await Promise.all([
          api.get(`/auctions/${id}`),
          api.get(`/bids/auction/${id}`)
        ]);
        if (!active) return;
        setAuction(auctionRes.data);
        setBids(bidsRes.data);

        if (user) {
          try {
            const watchRes = await api.get('/users/watchlist');
            setInWatchlist(watchRes.data.some(item => item._id === auctionRes.data.item?._id));
          } catch {
            // watchlist state is optional
          }
        }
      } catch (err) {
        console.error('Error fetching auction details:', err);
        setError('Failed to load auction details.');
      } finally {
        setLoading(false);
      }
    };

    fetchAuctionData();

    // Socket setup
    const token = localStorage.getItem('token');
    socket = io(SERVER_URL, { auth: token ? { token } : {} });

    socket.on('connect', () => {
      socket.emit('join_auction', id);
    });

    socket.on('new_bid', (data) => {
      setAuction(prev => prev ? { ...prev, currentBid: data.currentBid ?? data.amount, bidsCount: data.bidsCount } : prev);
      setBids(prev => [{
        _id: Math.random().toString(36),
        amount: data.amount,
        bidder: { name: data.bidder },
        createdAt: new Date().toISOString()
      }, ...prev]);
      if (data.endTime) setAuction(prev => prev ? { ...prev, endTime: data.endTime } : prev);
    });

    socket.on('auction_ended', () => {
      setEnded(true);
      fetchAuctionData();
    });

    socket.on('auction_update', (data) => {
      if (data.type === 'cancelled') fetchAuctionData();
      if (data.type === 'started') fetchAuctionData();
    });

    socket.on('payment_update', (data) => {
      if (data.paymentStatus === 'paid') fetchAuctionData();
    });

    return () => {
      active = false;
      if (socket) {
        socket.emit('leave_auction', id);
        socket.disconnect();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const placeBid = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }

    setError('');
    setSuccessMsg('');
    const amountNum = Number(bidAmount);

    if (isNaN(amountNum) || amountNum <= auction.currentBid) {
      setError(`Bid must be greater than $${auction.currentBid}`);
      return;
    }

    try {
      await api.post(`/bids/${id}`, { amount: amountNum });
      setSuccessMsg('Bid placed successfully!');
      setBidAmount('');
    } catch (err) {
      setError(err.response?.data?.message || 'Error placing bid');
    }
  };

  const toggleWatchlist = async () => {
    if (!user) {
      navigate('/login');
      return;
    }
    try {
      if (inWatchlist) {
        await api.delete(`/users/watchlist/${auction.item._id}`);
        setInWatchlist(false);
      } else {
        await api.post('/users/watchlist', { itemId: auction.item._id });
        setInWatchlist(true);
        setSuccessMsg('Added to your watchlist');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Error updating watchlist');
    }
  };

  const handlePay = async () => {
    setError('');
    setPaying(true);
    try {
      await api.post(`/auctions/${id}/pay`);
      setSuccessMsg('Payment successful! The seller has been notified.');
      const res = await api.get(`/auctions/${id}`);
      setAuction(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Payment failed');
    } finally {
      setPaying(false);
    }
  };

  const handleCancel = async () => {
    if (!window.confirm('Cancel this auction?')) return;
    try {
      await api.put(`/auctions/${id}/cancel`);
      const res = await api.get(`/auctions/${id}`);
      setAuction(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to cancel auction');
    }
  };

  if (loading) return (
    <div className="flex justify-center items-center min-h-screen">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
    </div>
  );

  if (!auction) return <div className="text-center text-red-500 mt-20 text-xl font-bold">Auction not found</div>;

  const isLive = auction.status === 'live' && !ended;
  const hasEnded = ended || auction.status === 'ended' || new Date() > new Date(auction.endTime);
  const isCancelled = auction.status === 'cancelled';
  const sellerId = auction.item?.seller?._id || auction.item?.seller;
  const isSeller = user && user.id === sellerId;
  const isWinner = hasEnded && auction.winner && user && (user.id === auction.winner._id || user.id === auction.winner);
  const canPay = isWinner && auction.winningBid && auction.paymentStatus === 'pending';

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto space-y-8">
            <div className="bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row border border-gray-100">
                <div className="md:w-1/2 h-96 md:h-auto relative bg-gray-100 flex items-center justify-center">
                    <img
                        src={auction.item?.images?.[0] ? `${SERVER_URL}/${auction.item.images[0].replace(/\\/g, '/')}` : "https://via.placeholder.com/600x600?text=No+Image"}
                        alt={auction.item?.title}
                        className="w-full h-full object-cover rounded-t-3xl md:rounded-l-3xl md:rounded-tr-none"
                    />
                    {!isLive && !hasEnded && !isCancelled && (
                        <div className="absolute top-4 left-4 bg-yellow-500 text-white px-4 py-1 rounded-full text-sm font-bold shadow-lg">
                            Upcoming
                        </div>
                    )}
                    {isLive && (
                        <div className="absolute top-4 left-4 bg-red-500 text-white px-4 py-1 rounded-full text-sm font-bold shadow-lg animate-pulse flex items-center">
                            <span className="w-2 h-2 rounded-full bg-white mr-2"></span>
                            LIVE NOW
                        </div>
                    )}
                    {hasEnded && (
                        <div className="absolute top-4 left-4 bg-gray-800 text-white px-4 py-1 rounded-full text-sm font-bold shadow-lg">
                            Ended
                        </div>
                    )}
                    {isCancelled && (
                        <div className="absolute top-4 left-4 bg-red-800 text-white px-4 py-1 rounded-full text-sm font-bold shadow-lg flex items-center">
                            <ShieldOff className="w-4 h-4 mr-1" />
                            Cancelled
                        </div>
                    )}
                </div>

                <div className="md:w-1/2 p-8 md:p-12 flex flex-col justify-between bg-white border-l border-gray-100">
                    <div>
                        <div className="flex justify-between items-start mb-4 gap-4">
                            <h1 className="text-4xl font-extrabold text-gray-900 leading-tight">
                                {auction.item?.title}
                            </h1>
                            <button
                                onClick={toggleWatchlist}
                                title={inWatchlist ? 'Remove from watchlist' : 'Add to watchlist'}
                                className={`p-3 rounded-full border transition-colors ${inWatchlist ? 'bg-red-50 border-red-200 text-red-500' : 'bg-gray-50 border-gray-200 text-gray-400 hover:text-red-400'}`}
                            >
                                <Heart className={`w-5 h-5 ${inWatchlist ? 'fill-current' : ''}`} />
                            </button>
                        </div>
                        <p className="text-gray-600 text-lg mb-8 leading-relaxed">
                            {auction.item?.description || "No description provided."}
                        </p>

                        <div className="grid grid-cols-2 gap-6 mb-8">
                            <div className="bg-indigo-50 p-6 rounded-2xl flex flex-col justify-center items-center">
                                <span className="text-indigo-800 font-semibold mb-2">Current Bid</span>
                                <span className="text-4xl font-black text-indigo-600">${auction.currentBid}</span>
                                <span className="text-xs text-indigo-400 mt-1">{auction.bidsCount} bid{auction.bidsCount === 1 ? '' : 's'}</span>
                            </div>
                            <div className="bg-gray-50 p-6 rounded-2xl flex flex-col justify-center items-center">
                                <span className="text-gray-500 font-semibold mb-2">{hasEnded ? 'Status' : 'Ends In'}</span>
                                <div className="flex items-center text-gray-800">
                                    <Clock className="w-5 h-5 mr-2" />
                                    {hasEnded
                                        ? <span className="text-xl">{isCancelled ? 'Cancelled' : 'Ended'}</span>
                                        : <Countdown endTime={auction.endTime} onExpire={() => setEnded(true)} />}
                                </div>
                            </div>
                        </div>

                        {error && (
                            <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 text-red-700 flex items-center rounded-r-lg">
                                <AlertCircle className="w-5 h-5 mr-3" />
                                {error}
                            </div>
                        )}

                        {successMsg && (
                            <div className="mb-6 p-4 bg-green-50 border-l-4 border-green-500 text-green-700 flex items-center rounded-r-lg">
                                <CheckCircle className="w-5 h-5 mr-3" />
                                {successMsg}
                            </div>
                        )}

                        {canPay && (
                            <div className="mb-6 p-6 bg-green-50 border border-green-200 rounded-2xl">
                                <h3 className="text-lg font-bold text-green-800 mb-1">🎉 You won this auction!</h3>
                                <p className="text-green-700 mb-4">Winning bid: ${auction.winningBid}. Complete payment to confirm your purchase.</p>
                                <button
                                    onClick={handlePay}
                                    disabled={paying}
                                    className="inline-flex items-center bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white font-bold py-3 px-6 rounded-xl transition-colors"
                                >
                                    <CreditCard className="w-5 h-5 mr-2" />
                                    {paying ? 'Processing...' : `Pay $${auction.winningBid}`}
                                </button>
                            </div>
                        )}

                        {hasEnded && auction.winner && !canPay && (
                            <div className="mb-6 p-4 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-800">
                                {auction.paymentStatus === 'paid'
                                    ? '✅ Payment completed.'
                                    : <>Winning bidder: <strong>{auction.winner.name}</strong> — winning bid ${auction.winningBid}</>}
                            </div>
                        )}

                        {isSeller && isLive && auction.bidsCount === 0 && (
                            <button
                                onClick={handleCancel}
                                className="mb-6 inline-flex items-center text-red-600 hover:text-red-700 font-semibold text-sm"
                            >
                                <ShieldOff className="w-4 h-4 mr-2" />
                                Cancel Auction
                            </button>
                        )}
                    </div>

                    {!hasEnded && !isCancelled && (
                        isSeller ? (
                            <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-xl text-yellow-800 text-sm">
                                This is your auction. Sellers cannot bid on their own items.
                            </div>
                        ) : (
                            <form onSubmit={placeBid} className="mt-4">
                                <label className="block text-sm font-semibold text-gray-700 mb-2">Your Bid Amount ($)</label>
                                <div className="flex space-x-4">
                                    <input
                                        type="number"
                                        min={auction.bidsCount > 0 ? auction.currentBid + auction.bidIncrement : auction.currentBid}
                                        step="0.01"
                                        value={bidAmount}
                                        onChange={(e) => setBidAmount(e.target.value)}
                                        placeholder={`Min: $${auction.bidsCount > 0 ? auction.currentBid + auction.bidIncrement : auction.currentBid}`}
                                        className="flex-1 rounded-xl shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-lg py-3 px-4 bg-gray-50 border border-gray-200"
                                    />
                                    <button
                                        type="submit"
                                        className="inline-flex justify-center items-center py-3 px-8 border border-transparent shadow-lg text-lg font-bold rounded-xl text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all duration-200 transform hover:-translate-y-1"
                                    >
                                        <Send className="w-5 h-5 mr-2" />
                                        Place Bid
                                    </button>
                                </div>
                            </form>
                        )
                    )}
                </div>
            </div>

            {/* Bidding History */}
            <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-100 p-8">
                <h3 className="text-2xl font-bold text-gray-900 mb-6 flex items-center border-b pb-4">
                    <Clock className="w-6 h-6 mr-3 text-indigo-500" />
                    Bid History
                </h3>
                {bids.length === 0 ? (
                    <div className="text-center text-gray-500 py-8 bg-gray-50 rounded-2xl flex flex-col items-center">
                        <Info className="w-12 h-12 text-gray-300 mb-4" />
                        <p className="text-lg">No bids yet. Be the first to place a bid!</p>
                    </div>
                ) : (
                    <div className="overflow-hidden border border-gray-100 rounded-2xl shadow-sm">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Bidder</th>
                                    <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Amount</th>
                                    <th className="px-6 py-4 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">Time</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {bids.map((bid, idx) => (
                                    <tr key={bid._id} className={idx === 0 ? "bg-indigo-50" : "hover:bg-gray-50 transition-colors duration-150"}>
                                        <td className="px-6 py-5 whitespace-nowrap text-sm font-medium text-gray-900 flex items-center">
                                            <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center mr-3">
                                                <User className="w-4 h-4 text-indigo-600" />
                                            </div>
                                            {bid.bidder?.name || 'Anonymous'}
                                            {idx === 0 && <span className="ml-3 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-200">Leading</span>}
                                        </td>
                                        <td className="px-6 py-5 whitespace-nowrap text-sm text-gray-900 font-bold">
                                            ${bid.amount}
                                        </td>
                                        <td className="px-6 py-5 whitespace-nowrap text-sm text-gray-500">
                                            {new Date(bid.createdAt).toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    </div>
  );
};

export default AuctionDetails;
