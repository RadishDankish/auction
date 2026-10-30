# AuctionHub — Full-Stack Real-Time Auction Platform

A MERN auction platform where users sign up with an email OTP, list items, schedule and run timed auctions, bid in real time over WebSockets, track a watchlist, pay for won auctions, and receive transactional emails. Admins get a panel for users and live auctions.

This README is written as a complete project + interview reference: architecture, code walkthrough, API, data model, security, setup, verification results, known limitations, and likely interview questions with answers.

> **Status:** Verified and working as of **29 October 2026**. Frontend production build and ESLint pass; a 46-check API smoke test passed (1 known edge case); the full browser flow (register → OTP → create item → start auction → live bid → admin panel) was exercised successfully.

---

## Table of contents

1. [Quick facts](#quick-facts)
2. [Features](#features)
3. [Tech stack](#tech-stack)
4. [Architecture](#architecture)
5. [Project structure](#project-structure)
6. [Getting started](#getting-started)
7. [Environment variables](#environment-variables)
8. [Domain model](#domain-model)
9. [Auction lifecycle](#auction-lifecycle)
10. [Authentication & security](#authentication--security)
11. [Bidding engine](#bidding-engine)
12. [Real-time layer (Socket.IO)](#real-time-layer-socketio)
13. [Background scheduler](#background-scheduler)
14. [Payments](#payments)
15. [Email notifications](#email-notifications)
16. [API reference](#api-reference)
17. [Frontend guide](#frontend-guide)
18. [Backend guide](#backend-guide)
19. [Verification report](#verification-report)
20. [Known limitations & technical debt](#known-limitations--technical-debt)
21. [Troubleshooting](#troubleshooting)
22. [Five-minute demo script](#five-minute-demo-script)
23. [Interview questions & answers](#interview-questions--answers)
24. [Roadmap](#roadmap)
25. [Glossary](#glossary)

---

## Quick facts

| Item | Value |
|---|---|
| Project type | Full-stack MERN auction platform (portfolio / learning project) |
| Frontend | React 19 + Vite 8 + React Router 7 + Tailwind CSS 3 |
| Backend | Node.js + Express 5 + Mongoose 9 + Socket.IO 4 |
| Database | MongoDB (local instance, `auction` database) |
| Auth | Email OTP (6 digits) + JWT (30-day expiry) + admin role |
| Real-time | Socket.IO rooms per auction (`auction_<id>`) |
| Scheduler | `node-cron`, every minute |
| Payments | Simulated checkout (no real gateway) |
| Email | Nodemailer/Gmail, or console logging in development |
| Uploads | Multer disk storage, `backend/src/uploads/`, max 5 MB, jpg/jpeg/png/webp |
| Tests | No committed automated test suite; verification was done with a temporary smoke test (see [Verification report](#verification-report)) |
| Tested on | Windows, Node **22.13.1**, npm **11.8.0** |

Seeded admin account (created by the seeder):

```text
Email:    admin@auction.local
Password: Admin@12345
```

Change this password immediately in any non-local environment.

---

## Features

### User-facing

- Email + password registration with a 6-digit OTP sent to the email address.
- Password login with a second OTP challenge (effectively two-factor login).
- JWT-authenticated session persisted in `localStorage`.
- Browse live, upcoming, ended, and cancelled auctions.
- Search auctions by keyword, filter by category and status.
- Auction detail page with image, description, current bid, bid count, countdown, and bid history.
- Place bids with server-side minimum-increment validation.
- Live bid updates and countdowns via Socket.IO without refreshing.
- Anti-sniping: a late bid extends the auction by two minutes.
- Watchlist (add/remove items, view from the dashboard).
- Seller dashboard:
  - My bids (highest bid vs outbid).
  - My items and their statuses.
  - Create an item with an uploaded image.
  - Start an auction for a draft item (duration, increment, optional reserve).
  - Edit profile (name, phone, password, avatar endpoint).
- Winner experience: after an auction ends, the winner sees a payment panel and can complete a simulated payment.
- Seller can cancel a scheduled auction, or a live auction that has no bids.
- Responsive Tailwind UI, countdown timers, live/upcoming/ended badges.

### Admin-facing

- Admin-only user list with verification and role.
- Admin-only live-auction list with cancel action.
- Admin can create/update/delete categories via the API.
- Admin can cancel any auction that has not ended (and has no bids if live).

### Platform behavior

- Automatic auction start and end through a cron scheduler.
- Reserve-price support: if the reserve is not met, the item is marked unsold and no winner is set.
- Outbid, auction-won, item-sold, and payment-confirmed emails.
- Rate limiting on general, auth, and bid endpoints.
- Helmet security headers, CORS allow-list, centralized error handling.
- Seeder for 10 categories and an admin user.

---

## Tech stack

### Frontend

| Technology | Version | Used for |
|---|---|---|
| React | 19.2 | UI components and hooks |
| Vite | 8.0 | Dev server, HMR, production bundler (Rolldown) |
| React Router DOM | 7.13 | Client-side routing |
| Axios | 1.13 | HTTP client with auth interceptor |
| Socket.IO Client | 4.8 | Real-time updates |
| Tailwind CSS | 3.4 | Utility-first styling + custom theme |
| PostCSS / Autoprefixer | 8.5 / 10.4 | CSS pipeline |
| date-fns | 4.1 | Countdown duration formatting |
| lucide-react | 0.577 | Icons |
| ESLint | 9.39 | Linting (`eslint.config.js`, flat config) |

### Backend

| Technology | Version | Used for |
|---|---|---|
| Node.js | 22.13 (tested) | Runtime, native ES modules |
| Express | 5.2 | HTTP framework / routing |
| Mongoose | 9.1 | MongoDB ODM, schemas, validation, populate |
| MongoDB | local service | Persistence |
| Socket.IO | 4.8 | WebSocket/fallback real-time transport |
| JSON Web Token | 9.0 | Stateless auth tokens |
| bcryptjs | 3.0 | Password hashing |
| express-validator | 7.3 | Request validation |
| express-rate-limit | 8.6 | Throttling |
| Helmet | 8.3 | Security headers |
| Multer | 2.0 | Multipart image uploads |
| node-cron | 4.2 | Per-minute auction scheduler |
| Nodemailer | 7.0 | Transactional email |
| dotenv | 17.2 | Environment configuration |
| nodemon | 3.1 (dev) | Auto-restart during development |

### Why these choices?

- **MERN** gives one language (JavaScript) across the stack and quick iteration; JSON maps naturally from MongoDB → Express → React.
- **MongoDB** fits auction data because bids are append-only documents and an auction evolves through statuses; embedding unbounded bid arrays would be a mistake, so bids live in their own collection.
- **Mongoose** provides schema validation, references/populate, and a clean model layer.
- **Socket.IO** handles reconnection, rooms, and fallback transports, which raw WebSockets do not provide out of the box.
- **JWT** keeps the API stateless and works cleanly with a separate SPA origin.
- **Tailwind** keeps styling co-located with markup and makes the dark hero/auth pages fast to build.
- **node-cron** is adequate for a single-instance demo; production would use a durable queue/worker.

---

## Architecture

### High-level

```mermaid
flowchart LR
    B["React SPA<br/>(Vite, :5173)"] -->|"REST /api/*"| E["Express 5 API<br/>(:5000)"]
    B <-->|"WebSocket + polling fallback"| S["Socket.IO server"]
    E --> P["Middleware pipeline<br/>Helmet · CORS · rate limit · JWT · validation"]
    P --> C["Controllers"]
    C --> M[("MongoDB<br/>Mongoose models")]
    C --> S
    K["node-cron scheduler<br/>every minute"] --> M
    K --> S
    C --> N["Nodemailer<br/>(Gmail or console)"]
    C --> U["Multer<br/>disk storage"]
    U --> F[("backend/src/uploads")]
    E -->|"static /uploads/*"| B
```

### Bid request flow

```mermaid
sequenceDiagram
    participant U as Bidder
    participant R as React
    participant A as Express
    participant D as MongoDB
    participant S as Socket.IO

    U->>R: Enter amount, click "Place Bid"
    R->>A: POST /api/bids/:auctionId { amount }
    A->>A: JWT auth + validation + rate limit
    A->>D: Auction.findOneAndUpdate({ live, currentBid < amount })
    alt Higher bid won the race
        D-->>A: null
        A-->>R: 409 "a higher bid was placed first"
    else Accepted
        D-->>A: updated auction
        A->>D: Reset previous isWinning, create new Bid
        A->>S: emit "new_bid" to room auction_<id>
        A-->>R: 201 Bid document
        S-->>R: "new_bid" for every viewer
    end
```

### Authentication flow

```mermaid
sequenceDiagram
    participant U as User
    participant R as React
    participant A as Express
    participant D as MongoDB
    participant M as Email/Console

    U->>R: Register (name, email, password)
    R->>A: POST /api/users/register
    A->>D: Save user, bcrypt password, SHA-256 OTP hash
    A->>M: Send 6-digit OTP (console in dev)
    A-->>R: 201 { message, email }
    R->>U: /verify?email=…&mode=register
    U->>R: Enter OTP
    R->>A: POST /api/users/verify-email
    A->>D: timingSafeEqual(SHA-256(otp), stored hash) + expiry check
    A-->>R: { token (JWT, 30d), user }
    R->>R: localStorage token + user, AuthContext update
```

### Runtime composition

- `src/server.js` creates the HTTP server, initializes Socket.IO and the scheduler, connects MongoDB, then listens.
- `src/app.js` builds the Express app (middleware, routes, 404, error handler) and is exported for testing/reuse.
- The frontend is a separate Vite SPA; it talks to `http://localhost:5000/api` by default and to the Socket.IO server at `http://localhost:5000`.

---

## Project structure

```text
auction/
├── README.md
├── backend/
│   ├── .env                     # local secrets (do not commit)
│   ├── .env.example             # documented env template
│   ├── .gitignore
│   ├── package.json
│   ├── package-lock.json
│   └── src/
│       ├── server.js            # HTTP + Socket.IO + cron + DB bootstrap
│       ├── app.js               # Express app, middleware, route mounting
│       ├── seeder.js            # 10 categories + admin user
│       ├── config/
│       │   └── db.js            # Mongoose connection
│       ├── controllers/
│       │   ├── userController.js
│       │   ├── categoryController.js
│       │   ├── itemController.js
│       │   ├── auctionController.js
│       │   └── bidController.js
│       ├── middleware/
│       │   ├── authMiddleware.js       # protect, admin
│       │   ├── errorMiddleware.js      # centralized error mapping
│       │   ├── rateLimitMiddleware.js  # apiLimiter, authLimiter, bidLimiter
│       │   └── validateMiddleware.js   # express-validator result handling
│       ├── models/
│       │   ├── User.js
│       │   ├── Category.js
│       │   ├── Item.js
│       │   ├── Auction.js
│       │   └── Bid.js
│       ├── routes/
│       │   ├── userRoutes.js
│       │   ├── categoryRoutes.js
│       │   ├── itemRoutes.js
│       │   ├── auctionRoutes.js
│       │   └── bidRoutes.js
│       ├── services/
│       │   ├── auctionScheduler.js    # start/end auctions every minute
│       │   ├── emailService.js        # OTP + auction emails
│       │   └── uploadService.js       # Multer config
│       ├── socket/
│       │   ├── socket.js              # Socket.IO init + rooms + auth handshake
│       │   └── auctionSocket.js        # placeholder for future handlers
│       ├── utils/
│       │   ├── ApiError.js
│       │   └── asyncHandler.js
│       └── uploads/                    # uploaded item images (served statically)
└── frontend/
    ├── .gitignore
    ├── package.json
    ├── index.html
    ├── vite.config.js
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── eslint.config.js
    └── src/
        ├── main.jsx
        ├── App.jsx                       # routes
        ├── config.js                     # API_URL / SERVER_URL
        ├── index.css                     # Tailwind layers + component classes
        ├── services/
        │   └── api.js                    # Axios + JWT interceptor
        ├── context/
        │   └── AuthContext.jsx           # user/login/logout/updateUser
        ├── components/
        │   ├── Navbar.jsx
        │   └── Countdown.jsx
        ├── pages/
        │   ├── Home.jsx
        │   ├── Login.jsx
        │   ├── Register.jsx
        │   ├── VerifyOtp.jsx
        │   ├── Auctions.jsx
        │   ├── AuctionDetails.jsx
        │   ├── Dashboard.jsx
        │   └── Admin.jsx
        └── assets/
            ├── hero.png
            ├── react.svg
            └── vite.svg
```

---

## Getting started

### Prerequisites

- Node.js **20+** (tested with 22.13.1) and npm.
- A running MongoDB server (local service is fine) or a MongoDB Atlas connection string.
- Optional: Gmail account with an app password for real emails. Without it, OTPs are printed to the backend console.

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env       # Windows: copy .env.example .env
```

Edit `backend/.env`:

```env
PORT=5000
MONGODB_URI="mongodb://localhost:27017/auction"
JWT_SECRET="replace-with-a-long-random-secret"
CLIENT_URL=http://localhost:5173
UPLOAD_PATH=src/uploads/
# Optional — if omitted, OTPs and notifications are logged to the console
EMAIL_USER=
EMAIL_PASS=
```

Seed categories and the admin user (destructive: it deletes all categories first):

```bash
npm run seed
```

Start the API in watch mode:

```bash
npm run dev
```

or in normal mode:

```bash
npm start
```

Expected console output:

```text
✅ MongoDB Connected: localhost
🚀 Server running on port 5000
📡 Socket.io initialized
⏰ Auction Scheduler active
```

Health check: <http://localhost:5000/> → `Auction API is running...`

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>.

Optional `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

The frontend derives the Socket.IO/static-file origin by stripping `/api` from that URL (`SERVER_URL` in `src/config.js`).

> **Important:** `CLIENT_URL` in the backend must match the exact origin where Vite is serving. If port 5173 is busy and Vite falls back to 5174, registration/login will fail with a generic "Failed to…" message because CORS rejects the origin. Fix by freeing 5173 or setting `CLIENT_URL=http://localhost:5174` and restarting the backend.

### 3. Log in

Register a normal user through the UI. The OTP appears in the backend console when SMTP is not configured:

```text
[DEV MODE] OTP for you@example.com: 123456
```

Admin login uses the seeded credentials and the same OTP step (the OTP is likewise logged to the console).

### 4. Production build

```bash
cd frontend
npm run build
npm run preview
```

Build output (verified): 2,133 modules, `dist/assets/index-*.js` ≈ 368 kB (115 kB gzip), CSS ≈ 28 kB (5.6 kB gzip).

---

## Environment variables

### Backend (`backend/.env`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `5000` | HTTP + Socket.IO port |
| `MONGODB_URI` | Yes | — | MongoDB connection string |
| `JWT_SECRET` | Yes | — | HMAC secret for signing JWTs; changing it invalidates all tokens |
| `CLIENT_URL` | No | `http://localhost:5173` | Allowed CORS origin (HTTP and Socket.IO) |
| `UPLOAD_PATH` | No | `src/uploads/` | Multer destination, relative to the backend working directory |
| `EMAIL_USER` | No | — | Gmail address for Nodemailer |
| `EMAIL_PASS` | No | — | Gmail app password (not the account password) |
| `NODE_ENV` | No | — | When `development`, error responses include a stack trace |

### Frontend (`frontend/.env`, optional)

| Variable | Default | Description |
|---|---|---|
| `VITE_API_URL` | `http://localhost:5000/api` | REST base URL; also used to derive the server origin for sockets and images |

> **Security note:** `backend/.env` is present locally and contains a real-looking JWT secret. Never commit `.env`; rotate `JWT_SECRET` and the seeded admin password before deploying. The included `.gitignore` excludes `.env`.

---

## Domain model

```mermaid
erDiagram
    USER ||--o{ ITEM : sells
    USER ||--o{ BID : places
    USER ||--o{ AUCTION : wins
    USER }o--o{ ITEM : watches
    CATEGORY ||--o{ ITEM : classifies
    CATEGORY ||--o{ CATEGORY : parent_of
    ITEM ||--|| AUCTION : auctioned_as
    AUCTION ||--o{ BID : receives

    USER {
        ObjectId _id
        String userId "UUID (public id)"
        String name
        String email "unique, lowercase"
        String password "bcrypt hash"
        String avatar
        String phone
        Boolean isVerified
        String otp "SHA-256 hash"
        Date otpExpires
        Boolean isAdmin
        ObjectId[] watchlist
    }
    CATEGORY {
        ObjectId _id
        String name "unique"
        String slug "unique"
        String description
        String icon
        ObjectId parent
        Boolean isActive
    }
    ITEM {
        ObjectId _id
        String title
        String description
        String[] images
        ObjectId category
        ObjectId seller
        String condition "new|used|refurbished"
        Number startingPrice
        Number currentPrice
        Number reservePrice
        String status "draft|active|sold|unsold|cancelled"
    }
    AUCTION {
        ObjectId _id
        ObjectId item "unique"
        Date startTime
        Date endTime
        Number currentBid
        ObjectId currentBidder
        Number bidIncrement
        String status "scheduled|live|ended|cancelled"
        Number winningBid
        ObjectId winner
        Number bidsCount
        String paymentStatus "not_required|pending|paid"
        Date paidAt
    }
    BID {
        ObjectId _id
        ObjectId auction
        ObjectId bidder
        Number amount
        Boolean isWinning
        Boolean isAutoBid
    }
```

### Model details

#### `User`

- `userId`: generated UUID; useful as a public identifier (currently not used by the UI).
- `email`: unique, lowercased by schema and normalized by validation.
- `password`: always a bcrypt hash (10 salt rounds).
- `otp` / `otpExpires`: OTP is stored **hashed** (SHA-256), expires in 10 minutes, and is cleared after successful verification.
- `isVerified`: login is rejected until the email is verified.
- `isAdmin`: checked by the `admin` middleware and used to show the admin nav link.
- `watchlist`: array of `Item` references (`$addToSet`/`$pull`, so no duplicates).
- `avatar`: defaults to a Gravatar placeholder; a real upload replaces it with `uploads/<filename>`.

#### `Category`

- Unique `name` and `slug`; slug is validated as lowercase letters, digits, and hyphens.
- Optional self-referencing `parent` for future nested categories (not used in the UI yet).
- `isActive` controls public listing.

#### `Item`

- `images`: array of relative paths such as `uploads/images-1773711017151.jpg`.
- `seller`: the authenticated creator.
- `condition`: `new` / `used` / `refurbished`.
- `startingPrice`: minimum first bid (also copied into `Auction.currentBid` at creation).
- `currentPrice`: updated to the winning bid when sold.
- `reservePrice`: minimum acceptable price; if unmet, the item is marked unsold.
- `status`: `draft` → `active` → `sold` / `unsold`; cancellation returns it to `draft`.

#### `Auction`

- `item` is `unique`, enforcing one auction document per item.
- `currentBid` starts at the item's `startingPrice`.
- `bidIncrement` defaults to 10 and is configurable at creation.
- `bidsCount` is incremented atomically with each accepted bid.
- `winningBid` / `winner` are set only when the auction ends and the reserve is met.
- `paymentStatus`: `not_required` (unsold), `pending` (won), `paid` (simulated checkout completed).

#### `Bid`

- Separate collection so auctions can have an unbounded history without document growth limits.
- `isWinning` marks the current leading bid; only the latest accepted bid should be winning.
- `isAutoBid` is reserved for a future proxy-bidding feature; it is always `false` today.
- Indexed by usage in queries only implicitly; see [Known limitations](#known-limitations--technical-debt).

### Relationship summary

- A user sells many items, places many bids, and can win many auctions.
- A category contains many items; categories may nest via `parent`.
- An item has exactly one auction document (enforced by a unique index).
- An auction has many bids; bids belong to one auction and one bidder.

---

## Auction lifecycle

```mermaid
stateDiagram-v2
    [*] --> scheduled: POST /api/auctions
    scheduled --> live: cron startTime <= now
    scheduled --> cancelled: owner/admin cancels
    live --> live: accepted bid (bidsCount++, anti-snipe may extend endTime)
    live --> ended: cron endTime <= now
    live --> cancelled: owner/admin cancels if bidsCount == 0
    ended --> [*]: winner pays (simulated)
    cancelled --> [*]
```

### Item status alongside the auction

| Event | Item status |
|---|---|
| Item created | `draft` |
| Auction created | `active` (even if the auction is still scheduled) |
| Auction ended with winner and reserve met | `sold`, `currentPrice = winningBid` |
| Auction ended without bids or reserve unmet | `unsold` |
| Auction cancelled | back to `draft` |

### Rules enforced

- `endTime` must be after `startTime` and in the future.
- Only the item's seller or an admin can create an auction for that item.
- Sold/cancelled items cannot be auctioned.
- An item cannot have two scheduled/live auctions (application check + unique index).
- A seller cannot bid on their own auction.
- Bids require a live auction and `now <= endTime`.
- First bid: at least the starting price (see the known equality edge case).
- Later bids: at least `currentBid + bidIncrement`.
- A live auction with bids cannot be cancelled.
- An ended auction cannot be cancelled.
- Only the winner can pay, only after the auction ended, and only once.
- If the reserve price is not met, there is no winner and no payment.

### Timing nuances

- The scheduler runs once per minute, so an auction created with `startTime = now` may remain `scheduled` for up to ~60 seconds before it becomes `live`.
- The `/auctions` page defaults to `status=live`, so a just-created auction may not appear there until the next scheduler tick. The dashboard shows the item and the message confirming the auction was created.
- Anti-sniping extends `endTime` by 2 minutes when a bid lands within the final 2 minutes. Repeated late bids can keep extending it (a common auction-house behavior).

---

## Authentication & security

### Registration

1. Validate `name`, `email`, `password` (min 6), normalize email.
2. Reject duplicate emails with `409`.
3. Hash the password with bcrypt (10 rounds).
4. Generate a random 6-digit OTP.
5. Store **SHA-256(OTP)** and a 10-minute expiry on the user.
6. Email the plaintext OTP (or print it to the console in dev mode).
7. Return `201` without a token — the user must verify.

### Email verification

- Compare `SHA-256(submitted OTP)` with the stored hash using `crypto.timingSafeEqual` to avoid timing leaks.
- Check `otpExpires`; reject invalid/expired codes with `400`.
- Mark the user verified, clear OTP fields, and issue a JWT (`{ id: userId }`, 30 days).
- Already-verified users get a friendly `200` response.

### Login (two-step)

1. `POST /users/login` verifies the email exists, is verified, and the password matches.
2. A fresh OTP is generated and stored hashed; the response says "OTP sent for login" (no token yet).
3. `POST /users/verify-login` validates the OTP, clears it, and returns a 30-day JWT and the user object.

### JWT usage

- The frontend stores `token` and `user` in `localStorage`.
- Axios injects `Authorization: Bearer <token>` on every request.
- `protect` verifies the JWT, loads the user, removes the password, and attaches `req.user`.
- `admin` checks `req.user.isAdmin`.
- Invalid/missing tokens return `401`; non-admins hitting admin routes get `403`.

### Socket authentication

- The client may pass `{ auth: { token } }` during the Socket.IO handshake.
- The server verifies the JWT and attaches `socket.user`, otherwise treats the socket as a guest.
- Room joins are open (guests can watch auctions); mutations still require REST + JWT.
- Important: socket identity is informational today; room membership is not restricted per user.

### Security controls

| Control | Where | Notes |
|---|---|---|
| Password hashing | `userController` | bcryptjs, salt rounds 10 |
| OTP hashing | `userController` | SHA-256 + `timingSafeEqual` |
| OTP expiry | `User.otpExpires` | 10 minutes |
| JWT auth | `authMiddleware` | 30-day expiry, Bearer header |
| Role check | `authMiddleware.admin` | Admin-only category/user routes |
| Security headers | `app.js` | Helmet, cross-origin resource policy enabled for images |
| CORS allow-list | `app.js`, `socket.js` | Only `CLIENT_URL`, credentials enabled |
| Request validation | `validateMiddleware` + route chains | express-validator |
| Rate limiting | `rateLimitMiddleware` | General 300/15 min, auth 10/15 min, bids 20/min |
| Upload restrictions | `uploadService` | 5 MB, jpg/jpeg/png/webp only |
| NoSQL injection reduction | Mongoose casting + whitelists | Item updates whitelist fields; category update is looser (see limitations) |
| Error hygiene | `errorMiddleware` | 500 messages are generic; stack only in development |
| Sensitive field stripping | Controllers | Password, OTP, and expiry removed from responses |
| Ownership checks | Items, auctions | Seller/admin only for mutations |
| Duplicate protection | Schema indexes + error mapper | E11000 → `409` |

### What is *not* protected (be ready to discuss)

- JWTs live in `localStorage`, so any XSS can steal them. HttpOnly cookies + CSRF protection would be safer.
- No refresh-token rotation, revocation list, or server-side logout.
- No password-reset flow and no "resend OTP" endpoint.
- Rate limiting is in-memory: it resets on restart and is per process, not shared across instances.
- Email templates interpolate user-controlled item titles into HTML without escaping; that is an HTML-injection risk in emails (React escapes UI output by default).
- Category update passes `req.body` straight to `findByIdAndUpdate`; whitelist fields to prevent mass assignment.
- `register` reveals whether an email already exists (`409`), enabling account enumeration.
- Upload validation trusts the declared MIME type and extension; magic-byte sniffing and image re-encoding are not implemented.
- Static uploads are served from the API origin with a cross-origin resource policy; production should use object storage + CDN.

---

## Bidding engine

### Validation order (`placeBid`)

1. Parse `amount`; require a finite number `> 0`.
2. Load the auction and its item.
3. Require `status === 'live'`.
4. Reject if `now > endTime`.
5. Reject if the bidder is the item's seller.
6. Compute the minimum:
   - No bids yet → `item.startingPrice` (fallback `currentBid`).
   - Otherwise → `currentBid + bidIncrement`.
7. Reject amounts below the minimum with a helpful `400`.
8. Perform an **atomic conditional update**:

```js
Auction.findOneAndUpdate(
  { _id: auctionId, status: 'live', currentBid: { $lt: amount } },
  { $set: { currentBid: amount, currentBidder: userId }, $inc: { bidsCount: 1 } },
  { new: true }
);
```

9. If no document matched, another bidder won the race → `409`.
10. Apply anti-sniping if the bid is within the last 2 minutes (extend by 2 minutes).
11. Mark previous winning bids as not winning; create the new `Bid` with `isWinning: true`.
12. Fire-and-forget an outbid email to the previous leader.
13. Emit `new_bid` to the auction room.
14. Return `201` with the bid.

### Why the atomic update matters

Two users can submit bids at the same instant. If the code read `currentBid`, compared in JavaScript, and then wrote, both could pass and the lower bid could overwrite the higher one. The conditional `findOneAndUpdate` makes the comparison and write a single MongoDB operation: only a request whose amount is greater than the stored `currentBid` can update it. `bidsCount` increments atomically in the same operation.

### Remaining race (honest answer)

- The `isWinning` flag update and bid creation happen **after** the atomic update and are not in a transaction. Under concurrent accepted bids, interleaving can transiently leave more than one bid flagged as winning. This was observed once during stress testing; the scheduler reconciles flags when the auction ends, and the authoritative `currentBid`/`currentBidder` are always correct.
- Fix options: MongoDB multi-document transaction (requires a replica set), a per-auction mutex/queue, a unique partial index on `{ auction, isWinning }` where `isWinning: true`, or storing the winning bid id on the auction and deriving flags from it.
- Equality edge case: because `currentBid` is initialized to `startingPrice` and the guard uses `$lt`, a first bid **exactly equal** to the starting price is rejected with `409` even though the pre-check says "at least starting price". The UI requires an amount greater than `currentBid`, so normal users never hit it. Fix: use `$lte` for the first bid, initialize `currentBid` to 0, or align the pre-check/message.

---

## Real-time layer (Socket.IO)

### Server setup (`src/socket/socket.js`)

- Allowed origin: `CLIENT_URL`.
- Optional JWT handshake auth; guests are allowed.
- Clients join a room named `auction_<auctionId>`.
- `leave_auction` removes the socket from the room.
- `getIO()` exposes the server instance to controllers, which emit events after DB writes.

### Events

| Direction | Event | Payload | Consumer |
|---|---|---|---|
| Client → server | `join_auction` | `auctionId` | Auction details page on connect |
| Client → server | `leave_auction` | `auctionId` | Auction details page on unmount |
| Server → client | `new_bid` | `{ auctionId, amount, bidder, currentBid, bidsCount, endTime }` | Updates current bid, count, bid history, countdown |
| Server → client | `auction_ended` | `{ auctionId, status, winningBid, winner }` | Marks ended and refetches |
| Server → client | `auction_update` | `{ type: 'started' \| 'ended' \| 'cancelled', auctionId }` | Sent globally on start/end, to the room on cancel |
| Server → client | `payment_update` | `{ auctionId, paymentStatus: 'paid' }` | Refetches auction when the winner pays |

### Frontend behavior (`AuctionDetails.jsx`)

- Fetches auction + bids in parallel.
- Connects with the stored JWT, joins the auction room.
- Appends new bids optimistically from `new_bid`, updates `currentBid`, `bidsCount`, and `endTime` (anti-snipe).
- Refetches on end/cancel/payment events.
- Disconnects and leaves the room on unmount.
- Note: the auctions list page does not subscribe to events; it refetches on filter changes only.

### Scaling note

The default Socket.IO adapter is in-memory, so all sockets must reach the same instance. Multiple Node instances require `@socket.io/redis-adapter` plus sticky sessions (or a WebSocket-only load balancer).

---

## Background scheduler

`src/services/auctionScheduler.js` registers `cron.schedule('* * * * *', ...)`, i.e. every minute at second 0.

### Start pass

- Finds `scheduled` auctions with `startTime <= now`.
- Sets them to `live`, sets the item to `active`.
- Emits `auction_update { type: 'started' }`.

### End pass

- Finds `live` auctions with `endTime <= now`, populating the item and current bidder.
- `hadBids = bidsCount > 0 && currentBidder`.
- `metReserve = hadBids && currentBid >= item.reservePrice`.
- If the reserve is met:
  - Set `winningBid`, `winner`, `paymentStatus = pending`.
  - Mark the item `sold` and update `currentPrice`.
  - Reset and re-mark the winning bid.
  - Email winner and seller.
- Otherwise:
  - Mark the item `unsold`, `paymentStatus = not_required`.
- Set the auction `ended` and emit `auction_ended` to the room plus a global `auction_update`.

### Failure behavior

- Each pass is wrapped in `try/catch`; errors are logged and the next minute retries.
- State is persisted, so a restart does not lose auctions: the next tick processes anything whose time has passed.
- Because the cron is in-process, running multiple backend instances would run the scheduler multiple times. For production: a single worker, leader election, or a durable job queue (BullMQ) with idempotent transitions.

---

## Payments

- **Simulated**, not a real payment gateway.
- `POST /api/auctions/:id/pay`:
  - Requires auth.
  - Auction must be `ended` and have a `winner`.
  - Only the winner may pay.
  - Rejects double payment (`400`).
  - Sets `paymentStatus = 'paid'`, `paidAt = now`.
  - Emails both winner and seller (fire-and-forget).
  - Emits `payment_update` to the auction room.
- The UI shows the payment panel only when the current user is the winner and `paymentStatus === 'pending'`.
- No order, shipping address, tax, refund, or webhook model exists.

**Production design:** Stripe Checkout Session + webhook (`checkout.session.completed`) with signature verification and idempotency keys; separate `Order`/`Payment` documents; escrow or platform fee handling; never trust a client "pay" call to mark money as received.

---

## Email notifications

`src/services/emailService.js` uses Nodemailer with Gmail when `EMAIL_USER`/`EMAIL_PASS` are set.

| Function | Trigger | Recipient |
|---|---|---|
| `sendOTP` | Register and login | The user |
| `sendOutbidEmail` | A newer bid replaces the previous leader | Previous leader |
| `sendAuctionWonEmail` | Scheduler ends an auction with a winner | Winner |
| `sendSellerSoldEmail` | Scheduler ends an auction with a winner | Seller |
| `sendPaymentConfirmedEmail` | Winner pays | Winner + seller |

Development behavior: if credentials are missing, OTPs are printed as `[DEV MODE] OTP for <email>: <code>` and other messages as `[DEV MODE] Email not sent ...`. This is why the verification tests could complete without SMTP.

Emails are fire-and-forget (`.catch(() => {})`) so a mail failure never blocks a bid, ending, or payment.

---

## API reference

Base URL: `http://localhost:5000/api`

Auth header for protected routes:

```http
Authorization: Bearer <jwt>
```

### Response conventions

- Successful reads return raw JSON documents/arrays (no envelope).
- Errors return:

```json
{
  "success": false,
  "status": 400,
  "message": "Human-readable message"
}
```

- In development, a `stack` field is added to error responses.
- Status codes used: `200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`.

### Auth / users

| Method | Endpoint | Auth | Body / query | Description |
|---|---|---|---|---|
| POST | `/users/register` | Public | `{ name, email, password, phone? }` | Create user, hash password, send signup OTP |
| POST | `/users/verify-email` | Public | `{ email, otp }` | Verify signup OTP, return JWT + user |
| POST | `/users/login` | Public | `{ email, password }` | Check credentials, send login OTP |
| POST | `/users/verify-login` | Public | `{ email, otp }` | Verify login OTP, return JWT + user |
| GET | `/users/profile` | User | — | Current user without secrets |
| PUT | `/users/profile` | User | multipart: `name?`, `phone?`, `password?`, `avatar?` | Update profile |
| GET | `/users/users` | Admin | — | All users (no secrets), newest first |
| GET | `/users/watchlist` | User | — | Populated watchlist items |
| POST | `/users/watchlist` | User | `{ itemId }` | Add item (idempotent via `$addToSet`) |
| DELETE | `/users/watchlist/:itemId` | User | — | Remove item |

### Categories

| Method | Endpoint | Auth | Body | Description |
|---|---|---|---|---|
| GET | `/categories` | Public | — | Active categories |
| GET | `/categories/:id` | Public | — | One category |
| POST | `/categories` | Admin | `{ name, slug, description?, icon?, parent? }` | Create |
| PUT | `/categories/:id` | Admin | partial category | Update |
| DELETE | `/categories/:id` | Admin | — | Delete |

### Items

| Method | Endpoint | Auth | Body / query | Description |
|---|---|---|---|---|
| GET | `/items` | Public | `keyword?`, `category?`, `status?` | List items (populated category + seller name), newest first |
| GET | `/items/:id` | Public | — | Item with seller (`name`, `avatar`) and full category |
| POST | `/items` | User | multipart: `title`, `description`, `category`, `condition`, `startingPrice`, `reservePrice?`, `images` (1–5) | Create draft item |
| PUT | `/items/:id` | Owner/Admin | whitelisted fields | Update; blocked for scheduled/live auctions and sold items |
| DELETE | `/items/:id` | Owner/Admin | — | Delete; blocked if a scheduled/live auction exists |

### Auctions

| Method | Endpoint | Auth | Body / query | Description |
|---|---|---|---|---|
| GET | `/auctions` | Public | `status?`, `keyword?`, `category?` | List auctions; populated item + category; sorted by `endTime` ascending |
| GET | `/auctions/:id` | Public | — | Auction with item, current bidder name, winner name/email |
| POST | `/auctions` | Owner/Admin | `{ item, startTime, endTime, bidIncrement?, reservePrice? }` | Create scheduled auction; sets item active |
| PUT | `/auctions/:id/cancel` | Owner/Admin | — | Cancel (not ended; live only if no bids); item → draft |
| POST | `/auctions/:id/pay` | Winner | — | Simulated payment after end |

### Bids

| Method | Endpoint | Auth | Body | Description |
|---|---|---|---|---|
| POST | `/bids/:auctionId` | User | `{ amount }` | Place a bid (bid rate limit: 20/min) |
| GET | `/bids/auction/:auctionId` | Public | — | Bid history, populated bidder name, highest first |
| GET | `/bids/my/history` | User | — | Current user's bids with populated auction + item, newest first |

### Examples

Register and verify:

```bash
curl -X POST http://localhost:5000/api/users/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Alice","email":"alice@example.com","password":"Secret123"}'

# OTP appears in the backend console in dev mode
curl -X POST http://localhost:5000/api/users/verify-email \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","otp":"123456"}'
```

Create an item (multipart):

```bash
curl -X POST http://localhost:5000/api/items \
  -H "Authorization: Bearer $TOKEN" \
  -F "title=Vintage Camera" \
  -F "description=Functional 1970s rangefinder" \
  -F "category=<categoryId>" \
  -F "condition=used" \
  -F "startingPrice=50" \
  -F "reservePrice=100" \
  -F "images=@camera.jpg"
```

Start an auction and bid:

```bash
curl -X POST http://localhost:5000/api/auctions \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"item":"<itemId>","startTime":"2026-10-29T10:00:00.000Z","endTime":"2026-10-30T10:00:00.000Z","bidIncrement":10,"reservePrice":100}'

curl -X POST http://localhost:5000/api/bids/<auctionId> \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"amount":60}'
```

### Validation highlights

- Register: name ≤ 50 chars, valid email, password ≥ 6.
- OTP: exactly 6 digits.
- Item: title ≤ 100, valid category ObjectId, condition enum, starting price > 0, optional non-negative reserve.
- Auction: valid item id, ISO-8601 start/end, end after start, future end, optional positive increment.
- Bid: positive numeric amount.
- Category: non-empty name, slug matching `^[a-z0-9-]+$`.

---

## Frontend guide

### Routes (`src/App.jsx`)

| Path | Page | Access |
|---|---|---|
| `/` | `Home` | Public |
| `/login` | `Login` | Public |
| `/register` | `Register` | Public |
| `/verify` | `VerifyOtp` | Public (requires `?email=…&mode=register\|login`) |
| `/auctions` | `Auctions` | Public |
| `/auctions/:id` | `AuctionDetails` | Public (bidding/payment require login) |
| `/dashboard` | `Dashboard` | Client redirects to login if no user |
| `/admin` | `Admin` | Client guard + server-enforced admin routes |

### Key components

- **`AuthContext`** — stores the user in React state and `localStorage`; `login`, `logout`, `updateUser`.
- **`Navbar`** — brand, auctions link, dashboard/admin links, greeting, logout.
- **`Countdown`** — ticks every second with `date-fns` `intervalToDuration`; calls `onExpire` when time runs out; renders "Ended".
- **`api.js`** — Axios instance with `baseURL` from env and a request interceptor that adds the Bearer token.
- **`config.js`** — exports `API_URL` and `SERVER_URL` (API URL without `/api`) for images and sockets.

### Page behavior

#### Home

Dark hero page with calls to action and three feature cards. Purely presentational.

#### Login / Register

Controlled forms; on success navigate to `/verify?email=…&mode=login|register`. The backend never returns a token from these first steps (OTP is mandatory).

#### VerifyOtp

Reads `email` and `mode` from the query string, posts to `verify-email` or `verify-login`, stores the returned user object (including `id` and `isAdmin`) plus the token, shows an alert, and returns home. If the query params are missing, it redirects to `/login`.

#### Auctions

Fetches categories once. A 300 ms debounced effect refetches `/auctions` when keyword/category/status changes. Renders cards with status badges, image fallback, current bid, bid count, and countdown/start time.

#### AuctionDetails

- Parallel fetch of auction and bids.
- Socket connect/join and event handling.
- Watchlist toggle (heart) for logged-in users.
- Seller sees a warning instead of the bid form.
- Client-side minimum matches the server rule: first bid `> currentBid`, later bids at least `currentBid + bidIncrement`.
- Winner payment panel and payment call.
- Cancel button for the seller when live with no bids.
- Bid history table with the leading bid highlighted.

#### Dashboard

Tabs:

1. **My Bids** — bid history with "Highest Bid" / "Outbid".
2. **My Items** — items whose populated seller id matches the logged-in user; draft items get a "Start Auction" form (days, increment, optional reserve).
3. **Watchlist** — remove items.
4. **Sell Item** — multipart form with image upload; fields validated by the backend.
5. **Profile** — name, phone, optional new password; email changes intentionally disabled.

#### Admin

Fetches users and live auctions in parallel, shows a users table and a cancel action per live auction. Client-side access check plus server-side `admin` middleware.

### Styling

- Tailwind config adds `primary`, `bg.dark`, `bg.card`, `border.color`, and the Inter font.
- `index.css` defines `.btn-primary`, `.btn-secondary`, `.input-field`, `.card`, and the dark body background.
- The landing/auth pages use the dark theme; auctions/dashboard/admin use light gray/white panels. This is a visual inconsistency worth unifying in a future redesign.
- Animations: gradient text, hover lifts, pulse on "LIVE", fade/slide on cards/forms.

### State management choice

Context + local component state + Axios is enough for this app's size. There is no Redux, Zustand, or TanStack Query. For a larger app, TanStack Query would add caching, retries, background refetching, and simpler socket-driven invalidation.

---

## Backend guide

### Request pipeline (`src/app.js`)

1. `helmet` (security headers; cross-origin resource policy allows images).
2. `cors` with `CLIENT_URL` and credentials.
3. `express.json()` and `express.urlencoded()`.
4. Static `/uploads` from the configured upload directory.
5. Route groups with rate limiters.
6. JSON 404 for unknown routes.
7. Centralized error handler.

### Middleware order per route

```text
protect → admin? → rate limiter? → multer (multipart)? → validate → controller
```

> Multer **must** run before `express-validator` for multipart requests, because `req.body` is empty until Multer parses the form. This ordering was a real bug found during verification and is now fixed in `itemRoutes.js`.

### Error handling

`asyncHandler` wraps async controllers and forwards rejected promises to `errorHandler`. The handler maps:

| Condition | Response |
|---|---|
| `CastError` (bad ObjectId) | `400 Invalid <path>` |
| Mongoose `ValidationError` | `400` joined messages |
| Duplicate key `11000` | `409 <field> already exists` |
| Malformed JSON (`entity.parse.failed`) | `400 Invalid JSON body` |
| `ApiError` | its `statusCode` and message |
| Anything else | `500 Internal Server Error` (generic) |

`ApiError` carries `statusCode`, `isOperational`, `success: false`, and an optional stack.

### Adding a new endpoint (pattern)

1. Add/extend a Mongoose model in `src/models/`.
2. Write a controller using `asyncHandler` and `ApiError`.
3. Add validation chains with `express-validator` and the shared `validate` middleware.
4. Create/extend a router; attach `protect` / `admin` and limiters as needed.
5. Mount the router in `app.js` under `/api/...`.
6. If it mutates auction state, emit a Socket.IO event via `getIO()`.
7. Update this README and add a test.

### Conventions

- ES modules (`import`/`export`) throughout; no CommonJS in app code.
- Controllers export named handlers.
- Errors are thrown, never manually written, so the central handler owns responses.
- Secrets come from environment variables.
- Ownership checks happen in controllers, not only in the UI.

---

## Verification report

**Date:** 29 October 2026
**Environment:** Windows, Node 22.13.1, npm 11.8.0, local MongoDB service
**Method:** production build + ESLint; isolated test database (`auction_test`) on port 5001; temporary Node smoke test; real Chromium browser session against the Vite dev server.

### Static/build checks

| Check | Result |
|---|---|
| `npm run build` (frontend) | ✅ Pass — 2,133 modules transformed |
| `npm run lint` (frontend) | ✅ Pass — no ESLint errors |
| Backend startup | ✅ MongoDB connected, HTTP listening, Socket.IO initialized, scheduler active |
| Health endpoint | ✅ `GET /` → 200 "Auction API is running..." |

### API smoke test — 46 passed, 0 failed, 1 known issue

Verified flows:

- Health, categories, auctions, items listing.
- Register → dev-mode OTP extraction → email verification → JWT.
- Profile access with valid token; `401` for missing/garbage tokens; password/OTP excluded from responses.
- Item creation with real multipart image upload (the bug found and fixed).
- Admin login → OTP → verify-login; admin can list users; non-admin gets `403`.
- Non-admin cannot create categories.
- Auction creation by the seller; duplicate auction rejected (`409`); invalid time range rejected (`400`).
- First bid above starting price accepted; below-minimum bid rejected (`400`); seller self-bid rejected (`403`).
- Concurrent bids: all requests handled without `500`, `currentBid` = highest bid, `bidsCount` consistent, history sorted highest-first.
- Watchlist add/remove.
- Scheduler: expired auction ended automatically, winner + winningBid set, item sold at the winning price, payment pending.
- Winner-only payment; double payment rejected; emails logged in dev mode.
- Owner cancellation of a scheduled auction.
- Malformed JSON → `400`; unknown route → `404` JSON; invalid ObjectId → `400`.

**Known issue:** the first bid exactly equal to the starting price returns `409` instead of `201`. The pre-check permits equality, but the atomic guard uses `currentBid < amount` while `currentBid` already equals the starting price. The UI requires a bid strictly greater than the current bid, so users do not hit this in normal use. It is documented as a fix item.

A transient race in the `isWinning` flags was observed during concurrent-bid stress (multiple bids temporarily flagged winning); the authoritative price and the final winner are correct, and the scheduler reconciles flags at auction end. See [Known limitations](#known-limitations--technical-debt).

### Browser end-to-end test

Performed in a real Chromium tab against `http://localhost:5174` (Vite) and the API on `:5001`:

1. ✅ Home page renders with navigation and CTAs; no console errors.
2. ✅ Register form → OTP screen (CORS initially failed because the backend allowed only `:5173`; restarting with `CLIENT_URL=:5174` proved the allow-list works as designed).
3. ✅ OTP read from the dev console → verified successfully.
4. ✅ `localStorage.user` contains `id` and `isAdmin`; nav shows the logged-in name.
5. ✅ Dashboard → Sell Item → filled form + uploaded `hero.png` → "Item created successfully!".
6. ✅ My Items shows the new item (seller matching works).
7. ✅ Start Auction with 7 days / increment 10 → "Auction started" message; API showed `reservePrice: 150` applied.
8. ✅ Auction detail page → placed a bid → "Bid placed successfully!"; current bid, bid count, history, and "Leading" badge updated via Socket.IO without a reload.
9. ✅ Admin login → OTP → `isAdmin: true`, Admin nav link visible → admin panel loaded 6 users and 1 live auction.
10. ✅ No uncaught console errors during the flows.

### Fixes made during verification

These were found by testing, not by reading the code:

1. **Item creation always failed with `400 Validation Error`** (`backend/src/routes/itemRoutes.js`).
   - Cause: the route validated before Multer, so `req.body` was empty for multipart requests; it also required a stray `item` field that the item form never sends.
   - Fix: run `upload.array('images', 5)` first, then `validate(itemValidation)`, and remove the auction-specific `item` rule from item creation.
2. **Logged-in user lacked `id` and `isAdmin`** (`frontend/src/pages/VerifyOtp.jsx`).
   - Cause: the UI stored only `_id`, `name`, and `email`, while pages compare against `user.id` and check `user.isAdmin`.
   - Effect: "My Items" was always empty, sellers could not see cancel controls, winners could not see the payment panel, and admins had no Admin link/access.
   - Fix: store the full user object returned by the backend, normalizing `id`/`_id`.
3. **Payment returned `500` after saving the payment** (`backend/src/controllers/auctionController.js`).
   - Cause: `emailService.js` has a default export, but the controller used a named dynamic import (`{ sendPaymentConfirmedEmail }` → `undefined`), so calling it threw after the database write.
   - Fix: import the default email service and call `emailService.sendPaymentConfirmedEmail`.
4. **Auction-level reserve price was ignored** (`backend/src/controllers/auctionController.js`).
   - The create-auction endpoint accepted `reservePrice` but never used it; the seller's dashboard sends it. It now updates the item's reserve before creating the auction.
5. Developer convenience: added `npm start` and `npm run seed` scripts and a backend `.gitignore`.

### Not verified / not present

- Real SMTP delivery (no credentials configured; development mode logs emails).
- Real payment provider.
- Automated test suite in the repository (the smoke test was temporary and removed).
- Multiple backend instances, Redis, or load balancing.
- Production deployment, HTTPS, CI/CD, Docker.
- Mobile browser/device testing beyond responsive CSS inspection.

---

## Known limitations & technical debt

Ordered roughly by impact if this were productionized:

1. **`Auction.item` is globally unique.** An item can never be re-auctioned after its first auction, even if unsold or cancelled, because the unique index persists. Fix: drop the unique index and rely on the scheduled/live check, or use a compound/partial index. (Requires `syncIndexes` on an existing database.)
2. **`isWinning` race under concurrency.** The atomic price update is correct, but winning-flag updates are not transactional. See the fix options above.
3. **First bid equal to starting price → `409`.** Inconsistent pre-check vs atomic guard; UI workaround exists.
4. **In-memory search/filtering in `getAuctions`.** Keyword and category filters are applied in Node after loading all auctions; this does not scale and consumes memory. Use an aggregation pipeline with `$lookup`/`$match`, or Atlas Search.
5. **Regex search on items is unindexed** and can be slow on large collections; escape handling prevents regex injection but not performance issues.
6. **No pagination** on auctions, items, users, or bid history. Add cursor or page/limit pagination.
7. **Missing database indexes** for common queries: `Auction.status + endTime`, `Bid.auction + amount`, `Item.category + status`, `Item.seller`.
8. **Single-process scheduler.** Multiple backend instances duplicate cron work; use a worker/leader election/queue.
9. **In-memory rate limits.** Reset on restart and are not shared; use a Redis store for multi-instance deployments.
10. **Single-node Socket.IO adapter.** Multi-instance needs the Redis adapter and sticky sessions.
11. **Local disk uploads.** Not durable across containers, no CDN, no image resizing, no malware scanning. Move to S3/Cloudinary and validate magic bytes.
12. **Simulated payments.** No Stripe/webhook/idempotency/order/refund/shipping.
13. **Email HTML injection.** Item titles are interpolated into email HTML without escaping. Escape or template with a safe renderer.
14. **JWT in `localStorage`.** XSS-exfiltratable; 30-day lifetime with no refresh/revocation. Use short-lived access tokens + HttpOnly refresh cookies and a revocation strategy.
15. **No password reset, OTP resend, or OTP attempt counter** (only the shared auth rate limit).
16. **Category update mass assignment.** `findByIdAndUpdate(req.params.id, req.body)` should use an allow-list like items.
17. **Account enumeration.** Registration reveals existing emails with `409`; login uses a generic message.
18. **No TypeScript, tests, CI, Docker, or API versioning.**
19. **No observability**: `console.log` only; no structured logs, request IDs, metrics, or error tracking.
20. **`crypto` npm dependency is unnecessary**; Node's built-in `crypto` is used. Remove the package.
21. **`asyncHandler` is redundant on Express 5** (it auto-forwards rejected promises), but keeping it is harmless and makes Express 4 compatibility possible.
22. **Email changes are blocked without a re-verification flow** — there is no endpoint to change email at all.
23. **UI consistency**: dark landing/auth vs light app pages; `index.html` title is still "frontend"; no mobile hamburger menu.
24. **Auction creation sets the item to `active` immediately**, even if the auction starts later; semantically the item could stay `draft`/`scheduled`.
25. **Scheduler latency**: up to ~60 seconds between the requested start/end time and the transition.
26. **Emails swallow errors**, so failures are invisible except console logs.
27. **No currency handling**: amounts are plain numbers rendered with `$`; no multi-currency or decimals strategy.
28. **Watchlist can contain inactive items**, and the UI shows limited metadata.
29. **Admin panel loads everything at once** and has no moderation actions beyond cancel.
30. **Anti-snipe can extend indefinitely** with repeated last-second bids; some platforms cap the number of extensions.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `MongoDB connection failed` / process exits | MongoDB not running or bad `MONGODB_URI` | Start the MongoDB service, check the URI and database name |
| `E11000 duplicate key ... item` | An auction already exists for that item (unique index) | Use another item; see limitation #1 |
| Validation error creating an item | Old code ordering, missing image, missing category, or price ≤ 0 | Ensure Multer runs before validation (current code), send 1–5 images, seed categories |
| Register/login says "Failed to … Please try again." | CORS origin mismatch (`CLIENT_URL` ≠ Vite origin) | Run Vite on the configured port or update `CLIENT_URL` and restart the API |
| OTP email never arrives | SMTP not configured or Gmail credentials rejected | Look for `[DEV MODE] OTP …` in the backend console; set a Gmail app password if real email is needed |
| Images return 404 | Backend started from the wrong working directory | Run `npm run dev` inside `backend/`; `UPLOAD_PATH`/static path are relative to `process.cwd()` |
| Socket updates do not appear | API not reachable, CORS, or wrong `VITE_API_URL` | Check the browser console/network tab; `SERVER_URL` is derived from `VITE_API_URL` |
| `Port 5000/5173 already in use` | Another process owns the port | Stop it, or change `PORT` / run Vite with a free port **and** update `CLIENT_URL` |
| JWT suddenly invalid | `JWT_SECRET` changed or the token expired (30 days) | Log in again |
| Seed command wiped categories | `seeder.js` deletes all categories by design | Recreate categories or back up first |
| Admin link missing | Logged-in user object has no `isAdmin` (older session) | Log out/in again; the current code stores the flag |
| Build warns about old Browserslist data | `caniuse-lite` is stale | Optional: `npx update-browserslist-db@latest` |

---

## Five-minute demo script

Useful for an interview or a quick review.

1. **Start everything** (three terminals or two):
   ```bash
   cd backend && npm run seed && npm run dev
   cd frontend && npm run dev
   ```
2. **Register** a new user in the browser. Copy the OTP from the backend console and verify.
3. **Open Dashboard → Sell Item**, fill the form, upload an image, submit. Point out the multipart upload and validation pipeline.
4. **My Items → Start Auction** with a short duration (the UI offers days; for a quick demo create one via API with `endTime` a minute ahead, or update it in MongoDB). Explain the scheduler.
5. **Open the auction** in a normal window and an incognito window, bid from both. Show the live bid, count, history, and countdown updating via Socket.IO without refresh.
6. **Try an invalid bid** below the minimum increment, then a bid by the seller (blocked) — explain server-side enforcement.
7. **Show the admin panel** by logging in as `admin@auction.local` / `Admin@12345` (OTP in console). Cancel a live auction with no bids.
8. **Let an auction end** (scheduler tick) and show the winner payment panel → pay → emails logged in the console.
9. **Open the API** with a quick `curl` or the network tab and show `409` on a stale bid, `401`/`403` on protected routes.
10. Close with the tradeoffs: atomic bidding, real-time, scheduler, and what you would change for scale.

---

## Interview questions & answers

### Project & architecture

**Q: Give me a 30-second overview.**
> AuctionHub is a MERN auction platform. Users register with email OTP, list items with images, and schedule auctions. Auctions are started and ended by a per-minute cron scheduler. Bids are validated on the server and written with an atomic conditional update so concurrent bids cannot overwrite a higher one. Socket.IO rooms push live bid, end, cancel, and payment events to everyone viewing that auction. Winners get a simulated checkout and email notifications; admins get user and live-auction oversight.

**Q: Why separate `Item` and `Auction` instead of putting everything in one document?**
> An item is a product; an auction is a time-bound sale event with bids, winner, and payment. Separating them keeps product data stable, lets an auction lifecycle evolve independently, and avoids mixing mutable sale state with catalog data. It also makes queries like "all live auctions" cheap and keeps bid history in its own collection. The current unique index limits re-auctioning; in production I would use a compound/partial index or drop the unique constraint.

**Q: Why a separate `Bid` collection rather than an array on `Auction`?**
> Bid history is unbounded. An embedded array would grow the document, approach the 16 MB BSON limit, and make concurrent updates contend on the same document. A separate collection gives append-only writes, easy sorting/indexing, and independent pagination. The tradeoff is an extra query/`populate` and the need to keep a denormalized `currentBid`/`bidsCount` on the auction.

**Q: Walk me through a bid from click to screen update.**
> React posts `{ amount }` to `/api/bids/:auctionId` with the JWT. Express runs Helmet/CORS/rate limiting, `protect` loads the user, and the bid limiter applies. The controller validates the amount, loads the auction, checks live status, end time, seller identity, and the minimum. It then runs `findOneAndUpdate` with a filter requiring `status: live` and `currentBid < amount`, setting the new price and bidder and incrementing `bidsCount`. If no document matches, it returns `409`. On success it applies anti-sniping, resets previous winning flags, creates the `Bid`, sends an outbid email, and emits `new_bid` to the room. The React detail page updates from the socket event; all other viewers get the same event.

**Q: What happens if two users bid at the same millisecond?**
> MongoDB serializes writes. The conditional `findOneAndUpdate` means only a request whose amount is greater than the stored value can match and update. If two equal or lower bids race, one wins and the other gets `409`. The price and bid count remain consistent. The known gap is the post-update winning-flag bookkeeping, which is not transactional and can transiently mark more than one bid; the final winner is still determined correctly at auction end.

**Q: Why is `bidsCount` incremented in the same update?**
> It keeps the denormalized counter consistent with the accepted price. If it were incremented in a separate write, a failure between the two would leave the count wrong, which affects the first-bid minimum rule and the UI.

### Authentication & security

**Q: Explain the auth flow.**
> Registration hashes the password with bcrypt, generates a 6-digit OTP, stores only its SHA-256 hash with a 10-minute expiry, and emails the plaintext code. The user posts the OTP; the server hashes it again and compares with `timingSafeEqual`. On success it marks the user verified and returns a 30-day JWT. Login repeats a password check and issues a fresh OTP (two-factor). Protected routes verify the JWT, load the user, and attach it to the request. Admin routes additionally check `isAdmin`.

**Q: Why hash the OTP if it expires in 10 minutes?**
> Defense in depth. A database leak or log exposure should not hand an attacker a live login code. Hashing plus expiry plus auth rate limiting reduces the window. A 6-digit code has low entropy, so the real protection is the short lifetime and rate limit; bcrypt/HMAC with a server secret would harden it further.

**Q: Why `timingSafeEqual`?**
> String comparison can exit early on the first differing byte, leaking timing information. Comparing fixed-length SHA-256 digests with `timingSafeEqual` takes the same time regardless of where they differ. We also check lengths first to avoid an exception.

**Q: Where is the JWT stored, and what are the tradeoffs?**
> `localStorage`, sent as a Bearer header. That is simple and CSRF-resistant because cookies are not used automatically, but any XSS can read it. A stronger design is a short-lived access token in memory plus a refresh token in an HttpOnly, Secure, SameSite cookie, with rotation and revocation. Also, logout is client-side only today, so a stolen token remains valid until expiry.

**Q: How do you prevent users from bidding on their own auction?**
> The bid controller compares the item's seller id to `req.user._id` before any write and returns `403`. The UI also replaces the bid form with a warning for sellers, but the server is the source of truth.

**Q: How are admin routes protected?**
> Two layers: `protect` authenticates the JWT, then `admin` checks `req.user.isAdmin`. Category mutations and the user list use both. The frontend also hides the admin link and shows an access-denied panel, but that is only UX, not security.

**Q: What about NoSQL injection and mass assignment?**
> Mongoose casts ids and applies schema types, and item updates use an allow-list. Category updates currently pass `req.body` directly, which is a mass-assignment risk and should be whitelisted. I would also use `express-mongo-sanitize` or explicit field selection and never pass raw query operators from the client.

**Q: What security headers are set?**
> Helmet with a cross-origin resource policy that still lets the SPA load uploaded images from the API origin. CORS allows only `CLIENT_URL`. Uploads are limited to images under 5 MB. Error responses hide 500 details outside development.

### Real-time

**Q: Why Socket.IO instead of polling?**
> Bids are latency-sensitive and many viewers watch the same auction. Polling every second wastes requests and still adds latency. Socket.IO gives push updates, automatic reconnection, rooms, and fallback transports. The tradeoff is connection state, scaling complexity, and testing effort.

**Q: How are rooms used?**
> Each auction has a room `auction_<id>`. The detail page emits `join_auction` on connect and leaves on unmount. Bid, end, cancel, and payment events are emitted to that room, so only interested clients receive them. Start/end also emit a global `auction_update` for list refreshes.

**Q: How would you scale WebSockets horizontally?**
> Add the Redis adapter so events fan out across Node instances, use sticky sessions or a WebSocket-only load balancer, and move rate limiting/presence to Redis. Also authenticate the socket handshake and authorize room joins if private data were pushed.

**Q: What if the socket disconnects?**
> Socket.IO reconnects automatically and the client rejoins on the `connect` event. The detail page also has REST-fetched state, so a missed event is corrected on the next fetch or reconnect; a production version would add a version/sequence number to detect gaps.

### Database

**Q: Why does `Auction.item` have `unique: true`?**
> To guarantee one auction document per item and prevent duplicate concurrent creations. The application also checks for scheduled/live auctions, but the index is the race-proof backstop. The downside is that it blocks re-auctioning forever; a partial/compound index or removing it with a status-aware check would be better.

**Q: Does `unique` validate?**
> No, it creates a unique index. Duplicate writes fail with code 11000, which the error middleware maps to `409`. Index creation should be verified in production (`syncIndexes`/migrations).

**Q: Which indexes would you add?**
> `{ status: 1, endTime: 1 }` and `{ status: 1, startTime: 1 }` on auctions, `{ auction: 1, amount: -1 }` and `{ auction: 1, createdAt: -1 }` on bids, `{ seller: 1 }` and `{ category: 1, status: 1 }` on items, and `{ bidder: 1, createdAt: -1 }` on bids for "my history". Then use `explain()` to verify.

**Q: How would you paginate?**
> For auctions, cursor-based pagination on `(endTime, _id)` is stable and efficient; for bid history, `(amount desc, _id)` or `createdAt desc`. Return `nextCursor` and a limit, cap the limit (e.g. 50), and add indexes that match the sort. Offset pagination is simpler but degrades and can skip/duplicate items during writes.

**Q: How would you fix the in-memory auction filtering?**
> Use an aggregation pipeline: `$lookup` the item and category, `$match` status/keyword/category, `$sort`, `$skip`/`$limit`. Add a text index or Atlas Search for keyword search. That moves work to MongoDB and avoids loading the whole collection into Node.

**Q: Would you use transactions?**
> For the winning-flag update and bid creation, yes, if the deployment uses a replica set (transactions are not supported on standalone MongoDB). Alternatively store `winningBidId` on the auction and derive flags, or serialize per-auction bid bookkeeping with a queue. Transactions add latency and retry complexity, so the simpler atomic price update is fine for the core invariant.

### Scheduler & lifecycle

**Q: How do auctions start and end?**
> A `node-cron` job runs every minute. It promotes `scheduled` auctions whose `startTime` has passed to `live`, and ends `live` auctions whose `endTime` has passed. Ending computes whether there were bids and whether the reserve was met, sets winner/winning bid or marks unsold, updates the item, sends emails, and emits socket events.

**Q: What if the server is down at the end time?**
> The state is in MongoDB and transitions are time-based, so on restart the next tick processes all overdue auctions. The only gap is the delay until the next minute and missed real-time events for clients who were disconnected; those clients refetch on load. A durable queue would make execution more precise and observable.

**Q: What happens with multiple backend instances?**
> Each would run its own cron and could process the same auction concurrently. The code is mostly idempotent at the state level (setting ended twice is harmless), but emails and events could duplicate, and start/end races are possible. I would run the scheduler in one worker, use a distributed lock/leader election, or use BullMQ with unique job ids.

**Q: Explain anti-sniping.**
> If a bid arrives in the last two minutes, `endTime` is extended by two minutes. This prevents last-millisecond sniping and mimics live auction houses. The extension is emitted in `new_bid` so clients update their countdowns. A production version might cap the number of extensions.

**Q: Explain reserve price.**
> A minimum acceptable sale price. When the auction ends, the scheduler compares `currentBid` to `item.reservePrice`. If it is not met (or there are no bids), the item becomes `unsold`, no winner is set, and payment is not required. The create-auction endpoint can override the item's reserve with the seller's input; this was a bug found and fixed during verification.

**Q: Why can a seller cancel only a live auction with no bids?**
> Once there are bids, cancellation would harm bidders and break trust. Scheduled auctions and live auctions with zero bids are safe to cancel; ended auctions cannot be cancelled. Cancelling returns the item to `draft`.

### Frontend

**Q: How does the frontend know the user is logged in?**
> `AuthContext` initializes from `localStorage`, exposes `login`/`logout`/`updateUser`, and the Navbar and route guards read it. Axios adds the token to every request. The backend remains authoritative for authorization.

**Q: Why Context instead of Redux?**
> The shared state is small: the authenticated user and a few page-level lists. Context avoids boilerplate. If caching, background refetching, or complex server state grew, I would use TanStack Query; for complex client state, Zustand/Redux.

**Q: How is the countdown implemented?**
> A `Countdown` component stores the remaining milliseconds, ticks every second with `setInterval`, formats with `date-fns` `intervalToDuration`, calls `onExpire`, and cleans up on unmount or when `endTime` changes. The server remains authoritative for whether a bid is accepted.

**Q: How does the UI stay in sync with the server?**
> Initial state comes from REST. Socket events patch the current auction and prepend bids. Critical actions (bid/pay) still refetch or rely on server responses; the server validates every operation.

**Q: How do you handle uploads?**
> A multipart form with `FormData` posts to `/items`; Axios lets the browser set the boundary. Multer stores the file with a generated name under `src/uploads`, and the API serves it statically. The backend also requires at least one image and restricts type/size.

**Q: What accessibility issues exist?**
> Several labels lack `htmlFor`/`id` associations, some icon-only buttons rely on `title` rather than visible text, and color contrast in the light gray text on white could be improved. Images have alt text in most places. I would run axe/Lighthouse and add keyboard/focus testing.

### Debugging & process

**Q: Tell me about the hardest bug you fixed.**
> Item creation was failing for every user with a generic `400 Validation Error`. The route ran `express-validator` before Multer, so for multipart requests `req.body` was empty and every field appeared missing; it also required an `item` field copied from the auction validation. I reproduced it with a multipart request, reordered the middleware so Multer parses the form first, removed the stray rule, and re-ran the end-to-end test. A second subtle one: the payment endpoint returned `500` even though the payment was saved, because it destructured a named export from a module that only had a default export. The fix was importing the default email service.

**Q: How did you verify the project?**
> I built and linted the frontend, started the API against an isolated test database, and ran a temporary smoke test covering auth, uploads, roles, auction creation, bidding (including concurrent requests), scheduler transitions, payment, cancellation, watchlist, and error handling. Then I drove the real UI in Chromium: registration, OTP from the dev console, item upload, auction start, live bidding, and the admin panel. That found the three functional bugs listed in the verification report.

**Q: What would you do differently if you started over?**
> Add TypeScript, write tests from the start (Vitest/Supertest + mongodb-memory-server, React Testing Library, Playwright for the critical flow), use HttpOnly refresh tokens, define explicit indexes and pagination, move search to MongoDB aggregation, use TanStack Query on the client, unify the design system, and containerize with Docker Compose. I would also model re-auctioning and payments properly from day one.

**Q: What are you most proud of?**
> The server-side bidding invariant and the real-time experience: the conditional atomic update prevents the classic lost-update bug, anti-sniping is handled server-side, and viewers see bids immediately. I also like that authorization is enforced in the API, not just hidden in the UI.

**Q: What is the biggest weakness?**
> Production readiness: there is no committed automated test suite, no real payment integration, single-instance scheduler/socket assumptions, local file storage, and JWT-in-localStorage. The feature set is solid for a portfolio project, but those are the first things I would address before calling it production-grade.

### Scaling & production

**Q: How would you deploy this?**
> Frontend as static files on a CDN (Vercel/Netlify/S3 + CloudFront). API and Socket.IO on a container platform with a load balancer and sticky sessions. MongoDB Atlas with a replica set (enables transactions). Redis for the Socket.IO adapter and rate limiting. Object storage for images. Environment secrets in a secret manager. HTTPS everywhere, health checks, structured logs, and Sentry. CI runs lint, tests, and build; migrations/index sync run as a deploy step. The scheduler runs as a single worker or a queue consumer.

**Q: How would you monitor it?**
> Structured JSON logs with request ids, latency/error-rate metrics, MongoDB slow-query logs, socket connection counts, scheduler job success/duration, email failure rates, and alerts on elevated 5xx/409 rates or overdue auctions. Add Sentry for exceptions and synthetic checks for the health endpoint.

**Q: What is your testing strategy going forward?**
> Unit tests for pure logic (minimum bid, reserve calculation, status transitions); integration tests with Supertest against an in-memory Mongo for auth, uploads, auctions, concurrency (parallel bid requests), and authorization; component tests for forms and countdown; one Playwright flow for register → list → bid; and a CI gate. Concurrency and scheduler tests are the highest value because those are the risky parts.

**Q: How would you make bidding idempotent?**
> Accept a client-generated idempotency key per bid attempt and store it with a unique index; retries return the original result. Also ensure the UI disables the submit button while a request is in flight (it partially does via state) and reconcile on `409` by refetching.

**Q: How would you prevent duplicate emails/events from retries?**
> Use outbox/queue patterns with idempotency keys and status transition guards (`updateOne` conditioned on the previous status), so a retried job sees the transition already applied and skips side effects. Emit events after the state change commits, or use a transactional outbox.

**Q: What MongoDB consistency model are you relying on?**
> Single-document operations are atomic, which is why the bid guard works. Multi-document invariants (price vs bid document vs winning flags vs item status) are not transactional today; a replica set plus transactions would cover them. Reads are eventually consistent with the UI through socket events and refetches.

**Q: How would you handle 10,000 concurrent viewers on one auction?**
> Socket.IO with Redis pub/sub, many Node instances behind a load balancer, room-based fan-out, and throttled/coalesced updates if bid rates are extreme. The REST bid path is the bottleneck; use a queue or sharded counters only if necessary. Read-heavy auction pages can be cached/CDN'd, but live price should stay authoritative.

### Behavioral

**Q: Why did you build this?**
> I wanted a project that exercises real backend concerns — auth with OTP, role-based access, file uploads, concurrency, scheduled state transitions, and WebSockets — rather than another CRUD app. Auctions naturally combine all of them in one domain.

**Q: How do you prioritize what to fix first?**
> Correctness and security first: auth/authorization, money-adjacent flows (bids/payments), and data invariants. Then reliability (tests, scheduler idempotency, observability), then scale (indexes, pagination, Redis), then polish (UI consistency, accessibility).

**Q: How do you explain a tradeoff you made?**
> The atomic bid update favors correctness for the price over full transactional consistency for the winning flags. It is simple, fast, and works on standalone MongoDB, at the cost of a transient UI inconsistency that self-heals. I would accept that for a demo, but for a real auction house I would pay the complexity of transactions or a per-auction serialization mechanism because the winner badge and "leading" state are user-visible and trust-sensitive.

---

## Roadmap

Short term (correctness and polish):

- [ ] Fix the first-bid equality edge case.
- [ ] Make winning-flag updates transactional or derive them from `winningBidId`.
- [ ] Relax/replace the unique `Auction.item` index to allow re-auctioning unsold items.
- [ ] Add pagination + indexes; move search/filtering into aggregation pipelines.
- [ ] Whitelist category update fields; escape email template variables.
- [ ] Add password reset, OTP resend, and OTP attempt limits.
- [ ] Unify the UI theme, fix `index.html` title, add a mobile menu.
- [ ] Add committed tests and a CI workflow.

Medium term:

- [ ] Real payments with Stripe Checkout + webhooks + order model.
- [ ] Object storage (S3/Cloudinary) and image processing.
- [ ] Refresh-token rotation with HttpOnly cookies.
- [ ] Redis adapter for Socket.IO, Redis rate limiting, queue-based scheduler.
- [ ] Structured logging, metrics, tracing, and error tracking.
- [ ] Docker Compose for local development and a documented deployment.

Long term:

- [ ] Proxy/auto-bidding (`isAutoBid` already reserved).
- [ ] Seller ratings, item authentication, shipping and escrow.
- [ ] Notifications (in-app + push), localization, multi-currency.
- [ ] TypeScript migration and shared API types.
- [ ] Auctions analytics dashboard and fraud detection.

---

## Glossary

| Term | Meaning |
|---|---|
| **Auction** | A timed sale event for one item, with a price, increment, status, and winner. |
| **Bid increment** | Minimum amount by which a new bid must exceed the current bid. |
| **Reserve price** | Secret minimum the seller will accept; below it the item is unsold. |
| **Anti-sniping** | Extending the end time when a late bid arrives. |
| **Current bid / current bidder** | Denormalized leading price and user on the auction. |
| **Winning bid** | Final price recorded when an auction ends with a winner. |
| **OTP** | One-time password, a 6-digit code valid for 10 minutes. |
| **JWT** | JSON Web Token, signed stateless auth credential. |
| **Room** | Socket.IO channel; here `auction_<id>`. |
| **Populate** | Mongoose operation that resolves references into documents. |
| **Cron** | Time-based scheduler; here every minute. |
| **CORS** | Browser policy controlling which origin may call the API. |
| **Idempotency** | Making repeated identical operations safe to retry. |
| **MERN** | MongoDB, Express, React, Node.js. |

---

## Credits & license

Built as a full-stack MERN portfolio project. Uses the MIT-licensed open-source packages listed in the two `package.json` files. No license file is currently included; add one before distributing.

For questions or a walkthrough, start the app and follow the [five-minute demo script](#five-minute-demo-script).
