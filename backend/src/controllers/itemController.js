import Item from '../models/Item.js';
import Auction from '../models/Auction.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';

export const createItem = asyncHandler(async (req, res) => {
    const { title, description, category, condition, startingPrice, reservePrice } = req.body;

    if (!req.files || req.files.length === 0) {
        throw new ApiError(400, 'At least one image is required');
    }

    const item = await Item.create({
        title,
        description,
        category,
        condition,
        startingPrice: Number(startingPrice),
        reservePrice: reservePrice !== undefined ? Number(reservePrice) : 0,
        currentPrice: Number(startingPrice),
        images: req.files.map(file => `uploads/${file.filename}`),
        seller: req.user._id,
        status: 'draft'
    });

    res.status(201).json(item);
});

export const getItems = asyncHandler(async (req, res) => {
    const { keyword, category, status } = req.query;

    const query = {};

    if (keyword) {
        query.title = { $regex: keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    }
    if (category) {
        query.category = category;
    }
    if (status) {
        query.status = status;
    }

    const items = await Item.find(query)
        .populate('category', 'name')
        .populate('seller', 'name')
        .sort({ createdAt: -1 });
    res.json(items);
});

export const getItemById = asyncHandler(async (req, res) => {
    const item = await Item.findById(req.params.id)
        .populate('seller', 'name avatar')
        .populate('category');

    if (!item) {
        throw new ApiError(404, 'Item not found');
    }
    res.json(item);
});

export const updateItem = asyncHandler(async (req, res) => {
    const item = await Item.findById(req.params.id);

    if (!item) {
        throw new ApiError(404, 'Item not found');
    }

    if (item.seller.toString() !== req.user._id.toString() && !req.user.isAdmin) {
        throw new ApiError(403, 'Not authorized');
    }

    const activeAuction = await Auction.findOne({ item: item._id, status: { $in: ['scheduled', 'live'] } });
    if (activeAuction || ['sold'].includes(item.status)) {
        throw new ApiError(400, 'Cannot update items with a scheduled/live auction or sold items');
    }

    const allowedFields = ['title', 'description', 'category', 'condition', 'startingPrice', 'reservePrice'];
    const updates = {};
    for (const field of allowedFields) {
        if (req.body[field] !== undefined) updates[field] = req.body[field];
    }

    const updated = await Item.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    res.json(updated);
});

export const deleteItem = asyncHandler(async (req, res) => {
    const item = await Item.findById(req.params.id);

    if (!item) {
        throw new ApiError(404, 'Item not found');
    }

    if (item.seller.toString() !== req.user._id.toString() && !req.user.isAdmin) {
        throw new ApiError(403, 'Not authorized');
    }

    const activeAuction = await Auction.findOne({ item: item._id, status: { $in: ['scheduled', 'live'] } });
    if (activeAuction) {
        throw new ApiError(400, 'Cannot delete an item with a scheduled or live auction');
    }

    await item.deleteOne();
    res.json({ message: 'Item removed' });
});
