import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

let io;

export const initSocket = (httpServer) => {
    io = new Server(httpServer, {
        cors: {
            origin: process.env.CLIENT_URL || "http://localhost:5173",
            methods: ["GET", "POST"]
        }
    });

    io.use(async (socket, next) => {
        if (socket.handshake.auth && socket.handshake.auth.token) {
            try {
                const token = socket.handshake.auth.token;
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                const user = await User.findById(decoded.id).select('-password');
                if (user) {
                    socket.user = user;
                } else {
                    socket.user = null;
                }
                next();
            } catch (err) {
                socket.user = null;
                next();
            }
        } else {
            socket.user = null;
            next();
        }
    });

    io.on('connection', (socket) => {
        console.log('User connected:', socket.user ? socket.user.name : 'Guest');

        socket.on('join_auction', (auctionId) => {
            socket.join(`auction_${auctionId}`);
            console.log(`User ${socket.user ? socket.user.name : 'Guest'} joined auction ${auctionId}`);
        });

        socket.on('leave_auction', (auctionId) => {
            socket.leave(`auction_${auctionId}`);
        });

        socket.on('disconnect', () => {
            console.log('User disconnected');
        });
    });

    return io;
};

export const getIO = () => {
    if (!io) {
        throw new Error('Socket.io not initialized!');
    }
    return io;
};
