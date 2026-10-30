import express from 'express';
import {
    placeBid,
    getAuctionBids,
    getUserBids
} from '../controllers/bidController.js';
import { protect } from '../middleware/authMiddleware.js';
import { bidLimiter } from '../middleware/rateLimitMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { body } from 'express-validator';

const router = express.Router();

router.route('/:auctionId')
    .post(
        protect,
        bidLimiter,
        validate([
            body('amount')
                .custom((value) => !isNaN(parseFloat(value)) && parseFloat(value) > 0)
                .withMessage('Bid amount must be a positive number')
        ]),
        placeBid
    );

router.route('/auction/:auctionId')
    .get(getAuctionBids);

router.route('/my/history')
    .get(protect, getUserBids);

export default router;
