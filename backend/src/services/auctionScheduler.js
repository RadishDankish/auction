import cron from 'node-cron';
import Auction from '../models/Auction.js';
import Item from '../models/Item.js';
import User from '../models/User.js';
import Bid from '../models/Bid.js';
import { getIO } from '../socket/socket.js';
import emailService from '../services/emailService.js';

const startAuctions = async () => {
    try {
        const now = new Date();
        const auctionsToStart = await Auction.find({
            status: 'scheduled',
            startTime: { $lte: now }
        }).populate('item');

        for (const auction of auctionsToStart) {
            auction.status = 'live';
            await auction.save();

            await Item.findByIdAndUpdate(auction.item._id, { status: 'active' });

            try {
                const io = getIO();
                io.emit('auction_update', { type: 'started', auctionId: auction._id });
            } catch (e) {
                console.error('Socket not ready/error', e);
            }

            console.log(`Auction ${auction._id} started`);
        }
    } catch (error) {
        console.error('Error starting auctions:', error);
    }
};

const endAuctions = async () => {
    try {
        const auctionsToEnd = await Auction.find({
            status: 'live',
            endTime: { $lte: new Date() }
        })
            .populate('item')
            .populate('currentBidder', 'email name');

        for (const auction of auctionsToEnd) {
            const hadBids = auction.bidsCount > 0 && auction.currentBidder;
            const metReserve = hadBids && auction.currentBid >= (auction.item.reservePrice || 0);

            if (metReserve) {
                auction.winningBid = auction.currentBid;
                auction.winner = auction.currentBidder._id;
                await Item.findByIdAndUpdate(auction.item._id, { status: 'sold', currentPrice: auction.currentBid });
                await Bid.updateMany({ auction: auction._id, isWinning: true }, { isWinning: false });
                await Bid.findOneAndUpdate(
                    { auction: auction._id, bidder: auction.currentBidder._id, amount: auction.currentBid },
                    { isWinning: true }
                );
                auction.paymentStatus = 'pending';

                // Notify winner and seller
                if (auction.currentBidder.email) {
                    emailService.sendAuctionWonEmail(auction.currentBidder.email, {
                        itemTitle: auction.item.title,
                        amount: auction.currentBid,
                        auctionId: auction._id
                    }).catch(() => {});
                }
                const seller = await Item.findById(auction.item._id).populate('seller', 'email');
                if (seller?.seller?.email) {
                    emailService.sendSellerSoldEmail(seller.seller.email, {
                        itemTitle: auction.item.title,
                        amount: auction.currentBid
                    }).catch(() => {});
                }
            } else {
                await Item.findByIdAndUpdate(auction.item._id, { status: 'unsold' });
                auction.paymentStatus = 'not_required';
            }

            auction.status = 'ended';
            await auction.save();

            try {
                const io = getIO();
                io.to(`auction_${auction._id}`).emit('auction_ended', {
                    auctionId: auction._id,
                    status: auction.status,
                    winningBid: auction.winningBid,
                    winner: auction.winner
                });
                io.emit('auction_update', { type: 'ended', auctionId: auction._id });
            } catch (e) {
                console.error('Socket not ready/error', e);
            }

            console.log(`Auction ${auction._id} ended`);
        }
    } catch (error) {
        console.error('Error ending auctions:', error);
    }
};

export const initScheduler = () => {
    cron.schedule('* * * * *', () => {
        startAuctions();
        endAuctions();
    });
};
