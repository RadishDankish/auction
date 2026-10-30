import express from 'express';
import {
    createItem,
    getItems,
    getItemById,
    updateItem,
    deleteItem
} from '../controllers/itemController.js';
import { protect } from '../middleware/authMiddleware.js';
import upload from '../services/uploadService.js';
import { validate } from '../middleware/validateMiddleware.js';
import { body } from 'express-validator';

const router = express.Router();

const itemValidation = [
    body('title').trim().notEmpty().withMessage('Title is required').isLength({ max: 100 }),
    body('description').trim().notEmpty().withMessage('Description is required'),
    body('category').isMongoId().withMessage('Valid category is required'),
    body('condition').isIn(['new', 'used', 'refurbished']).withMessage('Invalid condition'),
    body('startingPrice').isFloat({ min: 0.01 }).withMessage('Starting price must be a positive number'),
    body('reservePrice').optional().isFloat({ min: 0 }).withMessage('Reserve price must be non-negative'),
];

router.route('/')
    .get(getItems)
    // Multer must run before validation so req.body is populated for multipart form data
    .post(protect, upload.array('images', 5), validate(itemValidation), createItem);

router.route('/:id')
    .get(getItemById)
    .put(protect, updateItem)
    .delete(protect, deleteItem);

export default router;
