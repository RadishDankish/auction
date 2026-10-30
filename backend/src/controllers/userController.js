import User from '../models/User.js';
import Item from '../models/Item.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import ApiError from '../utils/ApiError.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import emailService from '../services/emailService.js';
import crypto from 'crypto';

const generateOTP = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
};

// OTPs are stored hashed so a DB leak doesn't expose live codes
const hashOTP = (otp) => {
    return crypto.createHash('sha256').update(String(otp)).digest('hex');
};

const verifyOTP = (provided, storedHash) => {
    if (!storedHash) return false;
    const providedHash = Buffer.from(hashOTP(provided), 'hex');
    const storedBuffer = Buffer.from(storedHash, 'hex');
    return providedHash.length === storedBuffer.length && crypto.timingSafeEqual(providedHash, storedBuffer);
};

const sanitizeUser = (user) => {
    const obj = user.toObject ? user.toObject() : user;
    delete obj.password;
    delete obj.otp;
    delete obj.otpExpires;
    return obj;
};

export const registerUser = asyncHandler(async (req, res) => {
    const { name, email, password, phone } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
        throw new ApiError(409, 'User already exists');
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const otp = generateOTP();

    const user = await User.create({
        name,
        email,
        password: hashedPassword,
        phone,
        otp: hashOTP(otp),
        otpExpires: Date.now() + 10 * 60 * 1000
    });

    await emailService.sendOTP(user.email, otp);

    res.status(201).json({
        message: 'Signup successful. OTP sent to email.',
        email: user.email
    });
});

export const verifyEmail = asyncHandler(async (req, res) => {
    const { email, otp } = req.body;

    const user = await User.findOne({ email });
    if (!user) throw new ApiError(404, 'User not found');

    if (user.isVerified) {
        return res.status(200).json({ message: 'User already verified' });
    }

    if (!verifyOTP(otp, user.otp) || user.otpExpires < Date.now()) {
        throw new ApiError(400, 'Invalid or expired OTP');
    }

    user.isVerified = true;
    user.otp = undefined;
    user.otpExpires = undefined;
    await user.save();

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' });

    res.json({
        message: 'Email verified successfully',
        token,
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            isAdmin: user.isAdmin,
            isVerified: user.isVerified
        }
    });
});

export const loginUser = asyncHandler(async (req, res) => {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user || !user.isVerified) throw new ApiError(401, 'Invalid credentials');

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) throw new ApiError(401, 'Invalid credentials');

    const otp = generateOTP();
    user.otp = hashOTP(otp);
    user.otpExpires = Date.now() + 10 * 60 * 1000;
    await user.save();

    await emailService.sendOTP(user.email, otp);

    res.json({
        message: 'OTP sent for login',
        email: user.email
    });
});

export const verifyLoginOtp = asyncHandler(async (req, res) => {
    const { email, otp } = req.body;

    const user = await User.findOne({ email });
    if (!user) throw new ApiError(404, 'User not found');

    if (!verifyOTP(otp, user.otp) || user.otpExpires < Date.now()) {
        throw new ApiError(400, 'Invalid or expired OTP');
    }

    user.otp = undefined;
    user.otpExpires = undefined;
    await user.save();

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '30d' });

    res.json({
        message: 'Login successful',
        token,
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            isAdmin: user.isAdmin,
            avatar: user.avatar,
            createdAt: user.createdAt
        }
    });
});

export const getProfile = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id).select('-password -otp -otpExpires');
    if (!user) throw new ApiError(404, 'User not found');
    res.json(user);
});

export const updateProfile = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id);
    if (!user) throw new ApiError(404, 'User not found');

    if (req.body.name) user.name = req.body.name;
    if (req.body.phone !== undefined) user.phone = req.body.phone;
    // Email changes are intentionally not allowed without re-verification

    if (req.body.password) {
        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(req.body.password, salt);
    }

    if (req.file) {
        // Normalize Windows path separators for URLs
        user.avatar = `uploads/${req.file.filename}`;
    }

    const updatedUser = await user.save();
    res.json(sanitizeUser(updatedUser));
});

export const getUsers = asyncHandler(async (req, res) => {
    const users = await User.find().select('-password -otp -otpExpires').sort({ createdAt: -1 });
    res.json(users);
});

export const getWatchlist = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id)
        .populate({ path: 'watchlist', populate: { path: 'category', select: 'name' } })
        .select('watchlist');
    res.json(user.watchlist);
});

export const addToWatchlist = asyncHandler(async (req, res) => {
    const { itemId } = req.body;
    const item = await Item.findById(itemId);
    if (!item) throw new ApiError(404, 'Item not found');

    await User.findByIdAndUpdate(
        req.user._id,
        { $addToSet: { watchlist: itemId } }
    );

    const user = await User.findById(req.user._id)
        .populate({ path: 'watchlist', populate: { path: 'category', select: 'name' } });
    res.json(user.watchlist);
});

export const removeFromWatchlist = asyncHandler(async (req, res) => {
    await User.findByIdAndUpdate(
        req.user._id,
        { $pull: { watchlist: req.params.itemId } }
    );

    const user = await User.findById(req.user._id)
        .populate({ path: 'watchlist', populate: { path: 'category', select: 'name' } });
    res.json(user.watchlist);
});
