import Bid from '../models/Bid.js';
import Auction from '../models/Auction.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import { getIO } from '../socket/socket.js';
import emailService from '../services/emailService.js';

const ANTI_SNIPE_WINDOW_MS = 2 * 60 * 1000;
const ANTI_SNIPE_EXTENSION_MS = 2 * 60 * 1000;

export const placeBid = asyncHandler(async (req, res) => {
    const { auctionId } = req.params;
    const amount = Number(req.body.amount);
    const userId = req.user._id;

    if (!Number.isFinite(amount) || amount <= 0) {
        throw new ApiError(400, 'Invalid bid amount');
    }

    const auction = await Auction.findById(auctionId).populate('item', 'seller title startingPrice');
    if (!auction) throw new ApiError(404, 'Auction not found');

    if (auction.status !== 'live') {
        throw new ApiError(400, 'Auction is not live');
    }

    const now = new Date();
    if (now > new Date(auction.endTime)) {
        throw new ApiError(400, 'Auction has ended');
    }

    // Sellers cannot bid on their own auction
    if (auction.item.seller.toString() === userId.toString()) {
        throw new ApiError(403, 'You cannot bid on your own auction');
    }

    // First bid must be at least the starting price; later bids need increment on top of currentBid
    let minBid;
    if (auction.bidsCount === 0) {
        minBid = auction.item.startingPrice || auction.currentBid;
    } else {
        minBid = auction.currentBid + auction.bidIncrement;
    }

    if (amount < minBid) {
        throw new ApiError(400, `Bid must be at least ${minBid}`);
    }

    const previousBidderId = auction.currentBidder;

    // Atomic update guards against race conditions between concurrent bids
    const updatedAuction = await Auction.findOneAndUpdate(
        {
            _id: auctionId,
            status: 'live',
            currentBid: { $lt: amount }
        },
        {
            $set: { currentBid: amount, currentBidder: userId },
            $inc: { bidsCount: 1 }
        },
        { new: true }
    );

    if (!updatedAuction) {
        throw new ApiError(409, 'Bid rejected - a higher bid was placed first. Please bid again.');
    }

    // Anti-sniping: extend auction if a bid arrives near the end
    let endTime = updatedAuction.endTime;
    if (endTime - now < ANTI_SNIPE_WINDOW_MS) {
        endTime = new Date(endTime.getTime() + ANTI_SNIPE_EXTENSION_MS);
        updatedAuction.endTime = endTime;
        await updatedAuction.save();
    }

    // Only the latest bid is winning
    await Bid.updateMany({ auction: auctionId, isWinning: true }, { isWinning: false });

    const bid = await Bid.create({
        auction: auctionId,
        bidder: userId,
        amount,
        isWinning: true
    });

    // Notify outbid user via email (fire and forget)
    if (previousBidderId && previousBidderId.toString() !== userId.toString()) {
        emailService.sendOutbidEmail(previousBidderId, {
            itemTitle: auction.item.title,
            amount,
            auctionId
        }).catch(() => {});
    }

    try {
        const io = getIO();
        io.to(`auction_${auctionId}`).emit('new_bid', {
            auctionId,
            amount,
            bidder: req.user.name,
            currentBid: updatedAuction.currentBid,
            bidsCount: updatedAuction.bidsCount,
            endTime
        });
    } catch (e) {
        console.error('Socket emit failed', e);
    }

    res.status(201).json(bid);
});

export const getAuctionBids = asyncHandler(async (req, res) => {
    const bids = await Bid.find({ auction: req.params.auctionId })
        .populate('bidder', 'name')
        .sort({ amount: -1 });
    res.json(bids);
});

export const getUserBids = asyncHandler(async (req, res) => {
    const bids = await Bid.find({ bidder: req.user._id })
        .populate({
            path: 'auction',
            populate: { path: 'item' }
        })
        .sort({ createdAt: -1 });
    res.json(bids);
});
