import { useState, useEffect, useContext } from 'react';
import { Navigate } from 'react-router-dom';
import api from '../services/api';
import { AuthContext } from '../context/AuthContext';
import { Users, Gavel, Ban } from 'lucide-react';

const Admin = () => {
    const { user, loading: authLoading } = useContext(AuthContext);
    const [users, setUsers] = useState([]);
    const [auctions, setAuctions] = useState([]);
    const [, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!user?.isAdmin) return;
        const fetchData = async () => {
            try {
                const [usersRes, auctionsRes] = await Promise.all([
                    api.get('/users/users'),
                    api.get('/auctions?status=live')
                ]);
                setUsers(usersRes.data);
                setAuctions(auctionsRes.data);
            } catch (err) {
                setError(err.response?.data?.message || 'Failed to load admin data');
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, [user]);

    if (authLoading) return <div className="text-center py-20 animate-pulse font-bold text-lg text-gray-500">Loading...</div>;
    if (!user) return <Navigate to="/login" />;
    if (!user.isAdmin) return <div className="text-center py-20 text-xl font-bold text-red-500">Access denied. Admins only.</div>;

    return (
        <div className="min-h-screen bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-6xl mx-auto space-y-8">
                <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight">Admin Panel</h1>
                {error && <div className="p-4 rounded-xl bg-red-50 text-red-700 border border-red-200">{error}</div>}

                {/* Live Auctions */}
                <div className="bg-white rounded-3xl shadow-lg p-8 border border-gray-100">
                    <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                        <Gavel className="w-6 h-6 mr-3 text-indigo-500" />
                        Live Auctions ({auctions.length})
                    </h2>
                    {auctions.length === 0 ? (
                        <p className="text-gray-500">No live auctions.</p>
                    ) : (
                        <div className="space-y-3">
                            {auctions.map(a => (
                                <div key={a._id} className="flex justify-between items-center p-4 bg-gray-50 rounded-xl border border-gray-200">
                                    <div>
                                        <span className="font-bold text-gray-900">{a.item?.title}</span>
                                        <span className="ml-3 text-sm text-gray-500">${a.currentBid} · {a.bidsCount} bids</span>
                                    </div>
                                    <button
                                        onClick={async () => {
                                            try {
                                                await api.put(`/auctions/${a._id}/cancel`);
                                                setAuctions(prev => prev.filter(x => x._id !== a._id));
                                            } catch (err) {
                                                alert(err.response?.data?.message || 'Failed to cancel');
                                            }
                                        }}
                                        className="inline-flex items-center px-4 py-2 text-sm font-bold text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                                    >
                                        <Ban className="w-4 h-4 mr-1" /> Cancel
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Users */}
                <div className="bg-white rounded-3xl shadow-lg p-8 border border-gray-100">
                    <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                        <Users className="w-6 h-6 mr-3 text-indigo-500" />
                        Registered Users ({users.length})
                    </h2>
                    <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Name</th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Email</th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Verified</th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Role</th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase">Joined</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {users.map(u => (
                                    <tr key={u._id} className="hover:bg-gray-50">
                                        <td className="px-6 py-4 font-medium text-gray-900">{u.name}</td>
                                        <td className="px-6 py-4 text-gray-600">{u.email}</td>
                                        <td className="px-6 py-4">{u.isVerified ? '✅' : '—'}</td>
                                        <td className="px-6 py-4">{u.isAdmin ? <span className="px-2 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs font-bold">Admin</span> : 'User'}</td>
                                        <td className="px-6 py-4 text-sm text-gray-500">{new Date(u.createdAt).toLocaleDateString()}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Admin;
