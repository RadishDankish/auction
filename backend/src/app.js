import express from "express";
import cors from "cors";
import path from "path";
import helmet from "helmet";
import { fileURLToPath } from "url";
import userRoutes from "./routes/userRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import itemRoutes from "./routes/itemRoutes.js";
import auctionRoutes from "./routes/auctionRoutes.js";
import bidRoutes from "./routes/bidRoutes.js";
import { errorHandler } from "./middleware/errorMiddleware.js";
import { apiLimiter } from "./middleware/rateLimitMiddleware.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Security headers
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static files (uploads)
app.use('/uploads', express.static(path.join(process.cwd(), process.env.UPLOAD_PATH || 'src/uploads')));

// Routes
app.use("/api/users", apiLimiter, userRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/items", apiLimiter, itemRoutes);
app.use("/api/auctions", apiLimiter, auctionRoutes);
app.use("/api/bids", apiLimiter, bidRoutes);

app.get("/", (req, res) => {
    res.send("Auction API is running...");
});

// 404 for unknown API routes
app.use((req, res) => {
    res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// Error Handling
app.use(errorHandler);

export default app;
