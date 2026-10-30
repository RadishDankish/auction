import mongoose from 'mongoose';

const auctionSchema = new mongoose.Schema({
    item: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Item',
        required: true,
        unique: true
    },
    startTime: {
        type: Date,
        required: true
    },
    endTime: {
        type: Date,
        required: true
    },
    currentBid: {
        type: Number,
        default: 0
    },
    currentBidder: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    bidIncrement: {
        type: Number,
        default: 10 // Default minimum increment
    },
    status: {
        type: String,
        enum: ['scheduled', 'live', 'ended', 'cancelled'],
        default: 'scheduled'
    },
    winningBid: {
        type: Number,
        default: null
    },
    winner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    bidsCount: {
        type: Number,
        default: 0
    },
    paymentStatus: {
        type: String,
        enum: ['not_required', 'pending', 'paid'],
        default: 'pending'
    },
    paidAt: {
        type: Date,
        default: null
    }
}, { timestamps: true });

const Auction = mongoose.model('Auction', auctionSchema);
export default Auction;
