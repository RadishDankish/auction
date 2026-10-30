import express from "express";
import {
  registerUser,
  verifyEmail,
  loginUser,
  verifyLoginOtp,
  getProfile,
  updateProfile,
  getUsers,
  getWatchlist,
  addToWatchlist,
  removeFromWatchlist
} from '../controllers/userController.js';
import { protect, admin } from '../middleware/authMiddleware.js';
import upload from '../services/uploadService.js';
import { validate } from '../middleware/validateMiddleware.js';
import { authLimiter } from '../middleware/rateLimitMiddleware.js';
import { body } from 'express-validator';

const router = express.Router();

const registerValidation = [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 50 }),
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

const loginValidation = [
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required'),
];

const otpValidation = [
  body('email').isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('otp').matches(/^\d{6}$/).withMessage('OTP must be a 6-digit code'),
];

const profileValidation = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('password').optional().isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

router.post("/register", authLimiter, validate(registerValidation), registerUser);
router.post("/verify-email", authLimiter, validate(otpValidation), verifyEmail);
router.post("/login", authLimiter, validate(loginValidation), loginUser);
router.post("/verify-login", authLimiter, validate(otpValidation), verifyLoginOtp);

router.route('/profile')
  .get(protect, getProfile)
  .put(protect, validate(profileValidation), upload.single('avatar'), updateProfile);

router.get('/users', protect, admin, getUsers);

router.route('/watchlist')
  .get(protect, getWatchlist)
  .post(protect, addToWatchlist);

router.delete('/watchlist/:itemId', protect, removeFromWatchlist);

export default router;

