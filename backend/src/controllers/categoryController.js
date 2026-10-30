import Category from '../models/Category.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';

export const getCategories = asyncHandler(async (req, res) => {
    const categories = await Category.find({ isActive: true });
    res.json(categories);
});

export const getCategoryById = asyncHandler(async (req, res) => {
    const category = await Category.findById(req.params.id);
    if (!category) {
        throw new ApiError(404, 'Category not found');
    }
    res.json(category);
});

export const createCategory = asyncHandler(async (req, res) => {
    const { name, slug, description, icon, parent } = req.body;
    const category = await Category.create({
        name,
        slug,
        description,
        icon,
        parent
    });
    res.status(201).json(category);
});

export const deleteCategory = asyncHandler(async (req, res) => {
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) {
        throw new ApiError(404, 'Category not found');
    }
    res.json({ message: 'Category removed' });
});

export const updateCategory = asyncHandler(async (req, res) => {
    const category = await Category.findByIdAndUpdate(
        req.params.id,
        req.body,
        { new: true, runValidators: true }
    );
    if (!category) {
        throw new ApiError(404, 'Category not found');
    }
    res.json(category);
});
