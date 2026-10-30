import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        required: true
    },
    images: [{
        type: String // URLs
    }],
    category: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
        required: true
    },
    seller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    condition: {
        type: String,
        enum: ['new', 'used', 'refurbished'],
        required: true
    },
    startingPrice: {
        type: Number,
        required: true,
        min: 0
    },
    currentPrice: {
        type: Number,
        default: 0
    },
    reservePrice: {
        type: Number,
        default: 0
    },
    status: {
        type: String,
        enum: ['draft', 'active', 'sold', 'unsold', 'cancelled'],
        default: 'draft'
    }
}, { timestamps: true });

const Item = mongoose.model('Item', itemSchema);
export default Item;
