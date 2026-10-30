import { useState, useEffect, useContext } from 'react';
import { Navigate } from 'react-router-dom';
import api from '../services/api';
import { SERVER_URL } from '../config';
import { AuthContext } from '../context/AuthContext';
import { Package, Gavel, PlusCircle, Activity, Heart, Settings } from 'lucide-react';

const Dashboard = () => {
    const { user, updateUser, loading: authLoading } = useContext(AuthContext);
    const [bids, setBids] = useState([]);
    const [myItems, setMyItems] = useState([]);
    const [watchlist, setWatchlist] = useState([]);
    const [categories, setCategories] = useState([]);
    const [activeTab, setActiveTab] = useState('bids');
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');

    const [newItem, setNewItem] = useState({ title: '', description: '', startingPrice: '', reservePrice: '', category: '', condition: 'new' });
    const [imageFile, setImageFile] = useState(null);

    const [auctionForm, setAuctionForm] = useState({ itemId: null, durationDays: 7, bidIncrement: 10, reservePrice: '' });
    const [profileForm, setProfileForm] = useState({ name: '', phone: '', password: '' });

    useEffect(() => {
        if (user) {
            fetchData();
            setProfileForm(prev => ({ ...prev, name: user.name || '', phone: user.phone || '' }));
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user]);

    const fetchData = async () => {
        try {
            const [bidsRes, itemsRes, catRes, watchRes] = await Promise.all([
                api.get('/bids/my/history'),
                api.get('/items'),
                api.get('/categories'),
                api.get('/users/watchlist')
            ]);
            setBids(bidsRes.data);
            setMyItems(itemsRes.data.filter(item => item.seller?._id === user.id || item.seller === user.id));
            setCategories(catRes.data);
            setWatchlist(watchRes.data);
            if (catRes.data.length > 0) {
                setNewItem(prev => ({ ...prev, category: prev.category || catRes.data[0]._id }));
            }
        } catch (err) {
            console.error('Error fetching dashboard data:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateItem = async (e) => {
        e.preventDefault();
        setMessage('');
        const formData = new FormData();
        formData.append('title', newItem.title);
        formData.append('description', newItem.description);
        formData.append('startingPrice', newItem.startingPrice);
        formData.append('condition', newItem.condition);
        if (newItem.category) formData.append('category', newItem.category);
        if (newItem.reservePrice) formData.append('reservePrice', newItem.reservePrice);
        if (imageFile) formData.append('images', imageFile);

        try {
            await api.post('/items', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            setMessage('Item created successfully!');
            setNewItem({ title: '', description: '', startingPrice: '', reservePrice: '', category: categories.length > 0 ? categories[0]._id : '', condition: 'new' });
            setImageFile(null);
            fetchData();
        } catch (err) {
            setMessage(err.response?.data?.message || 'Error creating item');
        }
    };

    const handleStartAuction = async (item, e) => {
        e.preventDefault();
        setMessage('');
        try {
            const startTime = new Date();
            const endTime = new Date(startTime.getTime() + auctionForm.durationDays * 24 * 60 * 60 * 1000);
            await api.post('/auctions', {
                item: item._id,
                startTime: startTime.toISOString(),
                endTime: endTime.toISOString(),
                bidIncrement: Number(auctionForm.bidIncrement) || 10,
                ...(auctionForm.reservePrice && { reservePrice: Number(auctionForm.reservePrice) })
            });
            setMessage(`Auction started for "${item.title}" (${auctionForm.durationDays} days)!`);
            setAuctionForm({ itemId: null, durationDays: 7, bidIncrement: 10, reservePrice: '' });
            fetchData();
        } catch (err) {
            setMessage(err.response?.data?.message || 'Error starting auction');
        }
    };

    const handleUpdateProfile = async (e) => {
        e.preventDefault();
        setMessage('');
        try {
            const res = await api.put('/users/profile', profileForm);
            if (updateUser && res.data) updateUser(res.data);
            setMessage('Profile updated successfully!');
            setProfileForm(prev => ({ ...prev, password: '' }));
        } catch (err) {
            setMessage(err.response?.data?.message || 'Error updating profile');
        }
    };

    const removeFromWatchlist = async (itemId) => {
        try {
            await api.delete(`/users/watchlist/${itemId}`);
            setWatchlist(prev => prev.filter(i => i._id !== itemId));
        } catch (err) {
            console.error('Error removing from watchlist:', err);
        }
    };

    if (authLoading || loading) return <div className="text-center py-20 animate-pulse font-bold text-lg text-gray-500">Loading Dashboard...</div>;
    if (!user) return <Navigate to="/login" />;

    return (
        <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-6xl mx-auto space-y-8">

                {/* Header Profile Section */}
                <div className="bg-gradient-to-r from-indigo-600 to-purple-600 rounded-3xl shadow-xl overflow-hidden flex flex-col md:flex-row items-center justify-between p-8 text-white">
                    <div className="flex items-center space-x-6">
                        <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center text-4xl font-bold uppercase border-4 border-white">
                            {user.name.charAt(0)}
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold">{user.name}</h1>
                            <p className="text-indigo-100 mt-1">{user.email}</p>
                            {user.isAdmin && <span className="mt-2 inline-block bg-white/20 px-3 py-1 rounded-full text-xs font-bold">ADMIN</span>}
                        </div>
                    </div>
                </div>

                {message && (
                    <div className={`p-4 rounded-xl border text-center font-semibold ${message.toLowerCase().includes('success') ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>{message}</div>
                )}

                {/* Tabs */}
                <div className="flex flex-wrap gap-x-2 gap-y-1 mb-6 border-b border-gray-200">
                    <button onClick={() => setActiveTab('bids')} className={`pb-4 px-4 text-lg font-semibold flex items-center ${activeTab === 'bids' ? 'border-b-4 border-indigo-500 text-indigo-600' : 'text-gray-500 hover:text-indigo-600 transition-colors'}`}>
                        <Gavel className="w-5 h-5 mr-2" /> My Bids
                    </button>
                    <button onClick={() => setActiveTab('items')} className={`pb-4 px-4 text-lg font-semibold flex items-center ${activeTab === 'items' ? 'border-b-4 border-indigo-500 text-indigo-600' : 'text-gray-500 hover:text-indigo-600 transition-colors'}`}>
                        <Package className="w-5 h-5 mr-2" /> My Items
                    </button>
                    <button onClick={() => setActiveTab('watchlist')} className={`pb-4 px-4 text-lg font-semibold flex items-center ${activeTab === 'watchlist' ? 'border-b-4 border-indigo-500 text-indigo-600' : 'text-gray-500 hover:text-indigo-600 transition-colors'}`}>
                        <Heart className="w-5 h-5 mr-2" /> Watchlist
                    </button>
                    <button onClick={() => setActiveTab('create')} className={`pb-4 px-4 text-lg font-semibold flex items-center ${activeTab === 'create' ? 'border-b-4 border-indigo-500 text-indigo-600' : 'text-gray-500 hover:text-indigo-600 transition-colors'}`}>
                        <PlusCircle className="w-5 h-5 mr-2" /> Sell Item
                    </button>
                    <button onClick={() => setActiveTab('profile')} className={`pb-4 px-4 text-lg font-semibold flex items-center ${activeTab === 'profile' ? 'border-b-4 border-indigo-500 text-indigo-600' : 'text-gray-500 hover:text-indigo-600 transition-colors'}`}>
                        <Settings className="w-5 h-5 mr-2" /> Profile
                    </button>
                </div>

                <div className="bg-white rounded-3xl shadow-lg p-8 border border-gray-100 min-h-[500px]">

                    {/* Bids Tab */}
                    {activeTab === 'bids' && (
                        <div>
                            <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                                <Activity className="w-6 h-6 mr-3 text-indigo-500" />
                                My Bidding History
                            </h2>
                            {bids.length === 0 ? (
                                <p className="text-gray-500 text-center py-10">You haven't placed any bids yet.</p>
                            ) : (
                                <div className="space-y-4">
                                    {bids.map((bid) => (
                                        <div key={bid._id} className="flex justify-between items-center p-5 bg-gray-50 rounded-2xl hover:bg-indigo-50 transition-colors border border-gray-200">
                                            <div className="flex items-center">
                                                <div className="mr-6 bg-white p-2 rounded-xl shadow-sm border border-gray-100">
                                                    <img
                                                        src={bid.auction?.item?.images?.[0] ? `${SERVER_URL}/${bid.auction.item.images[0].replace(/\\/g, '/')}` : "https://via.placeholder.com/100x100?text=Item"}
                                                        alt="Item"
                                                        className="w-16 h-16 object-cover rounded-lg"
                                                    />
                                                </div>
                                                <div>
                                                    <h3 className="text-lg font-bold text-gray-900">{bid.auction?.item?.title || 'Unknown Item'}</h3>
                                                    <p className="text-sm text-gray-500">{new Date(bid.createdAt).toLocaleString()}</p>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-2xl font-black text-indigo-600">${bid.amount}</div>
                                                <span className={`inline-block px-3 py-1 mt-1 text-xs font-bold rounded-full ${bid.isWinning ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                                    {bid.isWinning ? 'Highest Bid' : 'Outbid'}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Items Tab */}
                    {activeTab === 'items' && (
                        <div>
                            <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                                <Package className="w-6 h-6 mr-3 text-indigo-500" />
                                Items Listed For Auction / Sale
                            </h2>
                            {myItems.length === 0 ? (
                                <p className="text-gray-500 text-center py-10">You have no items.</p>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {myItems.map(item => (
                                        <div key={item._id} className="border border-gray-200 rounded-2xl p-5 flex flex-col justify-between">
                                            <div className="flex">
                                                <img
                                                    src={item.images?.[0] ? `${SERVER_URL}/${item.images[0].replace(/\\/g, '/')}` : "https://via.placeholder.com/150x150?text=Item"}
                                                    className="w-24 h-24 object-cover rounded-xl"
                                                    alt={item.title}
                                                />
                                                <div className="ml-4 flex flex-col justify-center">
                                                    <h3 className="font-bold text-lg text-gray-900">{item.title}</h3>
                                                    <p className="text-gray-500 font-semibold mb-2">Starting at ${item.startingPrice}</p>
                                                    <span className={`self-start px-3 py-1 rounded-full text-xs font-bold ${(item.status === 'active' || item.status === 'sold') ? 'bg-indigo-100 text-indigo-700' : item.status === 'unsold' ? 'bg-yellow-100 text-yellow-700' : 'bg-gray-100 text-gray-700'}`}>
                                                        Status: {item.status}
                                                    </span>
                                                </div>
                                            </div>
                                            {item.status === 'draft' && (
                                                auctionForm.itemId === item._id ? (
                                                    <form onSubmit={(e) => handleStartAuction(item, e)} className="mt-4 space-y-3 bg-indigo-50 p-4 rounded-xl">
                                                        <div className="grid grid-cols-3 gap-3">
                                                            <label className="text-xs font-semibold text-gray-600">
                                                                Days
                                                                <input type="number" min="1" value={auctionForm.durationDays} onChange={(e) => setAuctionForm({ ...auctionForm, durationDays: Number(e.target.value) })} className="input-field mt-1 w-full" required />
                                                            </label>
                                                            <label className="text-xs font-semibold text-gray-600">
                                                                Increment ($)
                                                                <input type="number" min="1" step="0.01" value={auctionForm.bidIncrement} onChange={(e) => setAuctionForm({ ...auctionForm, bidIncrement: e.target.value })} className="input-field mt-1 w-full" required />
                                                            </label>
                                                            <label className="text-xs font-semibold text-gray-600">
                                                                Reserve ($)
                                                                <input type="number" min="0" step="0.01" placeholder="Optional" value={auctionForm.reservePrice} onChange={(e) => setAuctionForm({ ...auctionForm, reservePrice: e.target.value })} className="input-field mt-1 w-full" />
                                                            </label>
                                                        </div>
                                                        <div className="flex gap-2">
                                                            <button type="submit" className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-xl text-sm transition-colors">Start Auction</button>
                                                            <button type="button" onClick={() => setAuctionForm({ itemId: null, durationDays: 7, bidIncrement: 10, reservePrice: '' })} className="px-4 bg-gray-200 hover:bg-gray-300 text-gray-700 font-bold py-2 rounded-xl text-sm transition-colors">Cancel</button>
                                                        </div>
                                                    </form>
                                                ) : (
                                                    <button
                                                        onClick={() => setAuctionForm({ itemId: item._id, durationDays: 7, bidIncrement: 10, reservePrice: '' })}
                                                        className="mt-4 w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 rounded-xl text-sm transition-colors"
                                                    >
                                                        Start Auction
                                                    </button>
                                                )
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Watchlist Tab */}
                    {activeTab === 'watchlist' && (
                        <div>
                            <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                                <Heart className="w-6 h-6 mr-3 text-red-400 fill-current" />
                                My Watchlist
                            </h2>
                            {watchlist.length === 0 ? (
                                <p className="text-gray-500 text-center py-10">Your watchlist is empty. Browse auctions and tap the heart icon to track items.</p>
                            ) : (
                                <div className="space-y-4">
                                    {watchlist.map(item => (
                                        <div key={item._id} className="flex justify-between items-center p-5 bg-gray-50 rounded-2xl border border-gray-200">
                                            <div className="flex items-center gap-4">
                                                <img
                                                    src={item.images?.[0] ? `${SERVER_URL}/${item.images[0].replace(/\\/g, '/')}` : "https://via.placeholder.com/80x80?text=Item"}
                                                    className="w-16 h-16 object-cover rounded-lg"
                                                    alt={item.title}
                                                />
                                                <div>
                                                    <h3 className="font-bold text-gray-900">{item.title}</h3>
                                                    <p className="text-sm text-gray-500">{item.status === 'active' ? `Current price: $${item.currentPrice}` : `Status: ${item.status}`}</p>
                                                </div>
                                            </div>
                                            <button onClick={() => removeFromWatchlist(item._id)} className="px-4 py-2 text-sm font-bold text-red-600 hover:bg-red-50 rounded-xl transition-colors">
                                                Remove
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Create Item Tab */}
                    {activeTab === 'create' && (
                        <div className="max-w-2xl mx-auto py-8">
                            <h2 className="text-3xl font-extrabold mb-8 text-center text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">
                                Sell an Item
                            </h2>

                            <form onSubmit={handleCreateItem} className="space-y-6">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Item Title</label>
                                    <input
                                        type="text"
                                        required
                                        maxLength={100}
                                        value={newItem.title}
                                        onChange={(e) => setNewItem({...newItem, title: e.target.value})}
                                        className="w-full rounded-xl shadow-sm focus:border-indigo-500 focus:ring-indigo-500 p-3 bg-gray-100 text-gray-700 border"
                                        placeholder="E.g., Vintage Rolex Submariner"
                                    />
                                </div>
                                <div className="grid grid-cols-2 text-gray-700 gap-6">
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">Category</label>
                                        <select
                                            value={newItem.category}
                                            onChange={(e) => setNewItem({...newItem, category: e.target.value})}
                                            className="w-full rounded-xl shadow-sm focus:border-indigo-500 focus:ring-indigo-500 p-3 bg-gray-50 border"
                                            required
                                        >
                                            <option value="">Select Category</option>
                                            {categories.map(c => (
                                                <option key={c._id} value={c._id}>{c.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">Condition</label>
                                        <select
                                            value={newItem.condition}
                                            onChange={(e) => setNewItem({...newItem, condition: e.target.value})}
                                            className="w-full rounded-xl shadow-sm focus:border-indigo-500 focus:ring-indigo-500 p-3 bg-gray-50 border"
                                            required
                                        >
                                            <option value="new">New</option>
                                            <option value="used">Used</option>
                                            <option value="refurbished">Refurbished</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="text-gray-700">
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Description</label>
                                    <textarea
                                        required
                                        value={newItem.description}
                                        onChange={(e) => setNewItem({...newItem, description: e.target.value})}
                                        className="w-full rounded-xl shadow-sm focus:border-indigo-500 focus:ring-indigo-500 p-3 bg-gray-50 border h-32 resize-none"
                                        placeholder="Describe your item in detail..."
                                    />
                                </div>
                                <div className="grid grid-cols-3 text-gray-700 gap-6">
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">Starting Price ($)</label>
                                        <input
                                            type="number"
                                            required
                                            min="0.01"
                                            step="0.01"
                                            value={newItem.startingPrice}
                                            onChange={(e) => setNewItem({...newItem, startingPrice: e.target.value})}
                                            className="w-full rounded-xl shadow-sm focus:border-indigo-500 focus:ring-indigo-500 p-3 bg-gray-50 border"
                                            placeholder="100.00"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">Reserve Price ($)</label>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            value={newItem.reservePrice}
                                            onChange={(e) => setNewItem({...newItem, reservePrice: e.target.value})}
                                            className="w-full rounded-xl shadow-sm focus:border-indigo-500 focus:ring-indigo-500 p-3 bg-gray-50 border"
                                            placeholder="Optional"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-gray-700 mb-2">Image</label>
                                        <input
                                            type="file"
                                            accept="image/jpeg,image/jpg,image/png,image/webp"
                                            onChange={(e) => setImageFile(e.target.files[0])}
                                            className="w-full rounded-xl shadow-sm p-2 bg-gray-50 border file:mr-2 file:py-1 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                                            required
                                        />
                                    </div>
                                </div>
                                <button type="submit" className="w-full flex justify-center py-4 px-4 border border-transparent rounded-xl shadow-lg text-lg font-bold text-white bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all transform hover:-translate-y-1">
                                    List Item
                                </button>
                            </form>
                        </div>
                    )}

                    {/* Profile Tab */}
                    {activeTab === 'profile' && (
                        <div className="max-w-md mx-auto py-8">
                            <h2 className="text-3xl font-extrabold mb-8 text-center text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600">
                                Profile Settings
                            </h2>
                            <form onSubmit={handleUpdateProfile} className="space-y-6">
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={profileForm.name}
                                        onChange={(e) => setProfileForm({...profileForm, name: e.target.value})}
                                        className="w-full rounded-xl shadow-sm focus:border-indigo-500 focus:ring-indigo-500 p-3 bg-gray-50 border"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">Phone</label>
                                    <input
                                        type="tel"
                                        value={profileForm.phone}
                                        onChange={(e) => setProfileForm({...profileForm, phone: e.target.value})}
                                        className="w-full rounded-xl shadow-sm focus:border-indigo-500 focus:ring-indigo-500 p-3 bg-gray-50 border"
                                        placeholder="+1 555 000 0000"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-semibold text-gray-700 mb-2">New Password (optional)</label>
                                    <input
                                        type="password"
                                        minLength={6}
                                        value={profileForm.password}
                                        onChange={(e) => setProfileForm({...profileForm, password: e.target.value})}
                                        className="w-full rounded-xl shadow-sm focus:border-indigo-500 focus:ring-indigo-500 p-3 bg-gray-50 border"
                                        placeholder="Leave blank to keep current"
                                    />
                                </div>
                                <div className="text-xs text-gray-400">Email address cannot be changed without re-verification.</div>
                                <button type="submit" className="w-full flex justify-center py-3 px-4 rounded-xl shadow-lg font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors">
                                    Save Changes
                                </button>
                            </form>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
