import express from 'express';
import {
    createAuction,
    getAuctions,
    getAuctionById,
    cancelAuction,
    payForAuction
} from '../controllers/auctionController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { body } from 'express-validator';

const router = express.Router();

const createAuctionValidation = [
    body('item').isMongoId().withMessage('Valid item id is required'),
    body('startTime').notEmpty().withMessage('Start time is required').isISO8601().withMessage('Start time must be a valid date'),
    body('endTime').notEmpty().withMessage('End time is required').isISO8601().withMessage('End time must be a valid date'),
    body('bidIncrement').optional().isFloat({ min: 0.01 }).withMessage('Bid increment must be positive'),
    body('reservePrice').optional().isFloat({ min: 0 }).withMessage('Reserve price must be non-negative'),
];

router.route('/')
    .get(getAuctions)
    .post(protect, validate(createAuctionValidation), createAuction);

router.put('/:id/cancel', protect, cancelAuction);
router.post('/:id/pay', protect, payForAuction);

router.route('/:id')
    .get(getAuctionById);

export default router;
