import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });

import Category from './models/Category.js';
import User from './models/User.js';
import bcrypt from 'bcryptjs';

const connectDB = async () => {
    try {
        const conn = await mongoose.connect(process.env.MONGODB_URI);
        console.log(`MongoDB Connected: ${conn.connection.host}`);
    } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exit(1);
    }
};

const categories = [
    { name: 'Electronics', slug: 'electronics', description: 'Gadgets, devices, and accessories' },
    { name: 'Antiques', slug: 'antiques', description: 'Vintage, collectible vintage items' },
    { name: 'Vehicles', slug: 'vehicles', description: 'Cars, bikes, and other transportation' },
    { name: 'Art', slug: 'art', description: 'Paintings, sculptures, and fine art' },
    { name: 'Watches', slug: 'watches', description: 'Luxury and everyday timepieces' },
    { name: 'Jewelry', slug: 'jewelry', description: 'Rings, necklaces, bracelets, and more' },
    { name: 'Fashion', slug: 'fashion', description: 'Clothing, shoes, and designer accessories' },
    { name: 'Real Estate', slug: 'real-estate', description: 'Properties, land, and housing' },
    { name: 'Collectibles', slug: 'collectibles', description: 'Coins, stamps, trading cards, etc.' },
    { name: 'Other', slug: 'other', description: 'Miscellaneous items' }
];

const importData = async () => {
    await connectDB();
    try {
        await Category.deleteMany();
        await Category.insertMany(categories);
        console.log('Categories Imported!');

        // Seed an admin account (change the password after first login)
        const adminEmail = 'admin@auction.local';
        const existingAdmin = await User.findOne({ email: adminEmail });
        if (!existingAdmin) {
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash('Admin@12345', salt);
            await User.create({
                name: 'Admin',
                email: adminEmail,
                password: hashedPassword,
                isAdmin: true,
                isVerified: true
            });
            console.log(`Admin user created: ${adminEmail} / Admin@12345 (change this password!)`);
        } else {
            console.log('Admin user already exists');
        }

        process.exit();
    } catch (error) {
        console.error(`${error}`);
        process.exit(1);
    }
};

importData();
