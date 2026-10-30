import Auction from '../models/Auction.js';
import Item from '../models/Item.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import { getIO } from '../socket/socket.js';
import emailService from '../services/emailService.js';

export const createAuction = asyncHandler(async (req, res) => {
    const { item, startTime, endTime, bidIncrement, reservePrice } = req.body;

    const start = new Date(startTime);
    const end = new Date(endTime);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        throw new ApiError(400, 'Invalid start or end time');
    }
    if (start >= end) {
        throw new ApiError(400, 'End time must be after start time');
    }
    if (end <= new Date()) {
        throw new ApiError(400, 'End time must be in the future');
    }

    const itemData = await Item.findById(item);
    if (!itemData) {
        throw new ApiError(404, 'Item not found');
    }
    if (itemData.seller.toString() !== req.user._id.toString() && !req.user.isAdmin) {
        throw new ApiError(403, 'Not authorized');
    }
    if (itemData.status === 'sold' || itemData.status === 'cancelled') {
        throw new ApiError(400, 'This item can no longer be auctioned');
    }

    const existingAuction = await Auction.findOne({ item, status: { $in: ['scheduled', 'live'] } });
    if (existingAuction) {
        throw new ApiError(409, 'An auction already exists for this item');
    }

    const increment = Number(bidIncrement);
    const reserve = Number(reservePrice);

    // Optional reserve price supplied when scheduling the auction overrides the item's value
    if (reservePrice !== undefined && reservePrice !== '' && Number.isFinite(reserve) && reserve >= 0) {
        itemData.reservePrice = reserve;
    }

    const auction = await Auction.create({
        item,
        startTime: start,
        endTime: end,
        bidIncrement: Number.isFinite(increment) && increment > 0 ? increment : 10,
        currentBid: itemData.startingPrice
    });

    itemData.status = 'active';
    await itemData.save();

    res.status(201).json(auction);
});

export const getAuctions = asyncHandler(async (req, res) => {
    const { status, keyword, category } = req.query;
    const query = {};
    if (status && ['scheduled', 'live', 'ended', 'cancelled'].includes(status)) {
        query.status = status;
    }

    let auctionsQuery = Auction.find(query)
        .populate({
            path: 'item',
            populate: { path: 'category', select: 'name slug' }
        })
        .sort({ endTime: 1 });

    let auctions = await auctionsQuery.lean();

    // Post-filter on populated item fields
    if (keyword) {
        const kw = keyword.toLowerCase();
        auctions = auctions.filter(a => (a.item?.title || '').toLowerCase().includes(kw));
    }
    if (category) {
        auctions = auctions.filter(a =>
            a.item?.category?.slug === category || a.item?.category?._id?.toString() === category
        );
    }

    res.json(auctions);
});

export const getAuctionById = asyncHandler(async (req, res) => {
    const auction = await Auction.findById(req.params.id)
        .populate('item')
        .populate('currentBidder', 'name')
        .populate('winner', 'name email');
    if (!auction) throw new ApiError(404, 'Auction not found');
    res.json(auction);
});

// Admin/seller manual cancel — only before the auction goes live or while live with no bids
export const cancelAuction = asyncHandler(async (req, res) => {
    const auction = await Auction.findById(req.params.id).populate('item');
    if (!auction) throw new ApiError(404, 'Auction not found');

    const isOwner = auction.item.seller.toString() === req.user._id.toString();
    if (!isOwner && !req.user.isAdmin) {
        throw new ApiError(403, 'Not authorized');
    }

    if (auction.status === 'ended') {
        throw new ApiError(400, 'Cannot cancel an ended auction');
    }
    if (auction.status === 'live' && auction.bidsCount > 0) {
        throw new ApiError(400, 'Cannot cancel a live auction that has bids');
    }

    auction.status = 'cancelled';
    await auction.save();
    await Item.findByIdAndUpdate(auction.item._id, { status: 'draft' });

    try {
        const io = getIO();
        io.to(`auction_${auction._id}`).emit('auction_update', { type: 'cancelled', auctionId: auction._id });
    } catch (e) {
        console.error('Socket emit failed', e);
    }

    res.json(auction);
});

// Simulated payment checkout — winner only, after auction ends
export const payForAuction = asyncHandler(async (req, res) => {
    const auction = await Auction.findById(req.params.id).populate('item').populate('winner', 'email name');
    if (!auction) throw new ApiError(404, 'Auction not found');

    if (auction.status !== 'ended') throw new ApiError(400, 'Auction has not ended yet');
    if (!auction.winner) throw new ApiError(400, 'This auction had no winning bidder');
    if (auction.winner._id.toString() !== req.user._id.toString()) {
        throw new ApiError(403, 'Only the winner can pay for this auction');
    }
    if (auction.paymentStatus === 'paid') throw new ApiError(400, 'This auction has already been paid');

    // Simulated payment gateway — replace with Stripe/PayPal integration for production
    auction.paymentStatus = 'paid';
    auction.paidAt = new Date();
    await auction.save();

    const seller = await Item.findById(auction.item._id).populate('seller', 'email name');
    if (seller?.seller) {
        emailService.sendPaymentConfirmedEmail({
            winnerEmail: auction.winner.email,
            sellerEmail: seller.seller.email,
            itemTitle: auction.item.title,
            amount: auction.winningBid
        }).catch(() => {});
    }

    try {
        const io = getIO();
        io.to(`auction_${auction._id}`).emit('payment_update', {
            auctionId: auction._id,
            paymentStatus: 'paid'
        });
    } catch (e) {
        console.error('Socket emit failed', e);
    }

    res.json({ message: 'Payment successful', auctionId: auction._id, paymentStatus: auction.paymentStatus, paidAt: auction.paidAt });
});
