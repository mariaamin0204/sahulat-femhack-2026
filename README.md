# Sahulat (سہولت) — Everyday Services Super App

Built for **Saylani FemHack 2026 (MWAD Final Track)**.  
Sahulat is a full-stack MERN + Socket.IO (HTTP long-polling) marketplace connecting Pakistani households with CNIC-verified service specialists across home maintenance, health care, cleaning, and tutoring.

## Tech Stack
- **Frontend:** React 18 (Vite), Tailwind CSS v4, React Router DOM, Axios, React Hook Form, GSAP, Lucide Icons, Socket.IO Client (`polling`), QRCode.react
- **Backend:** Node.js, Express.js, MongoDB + Mongoose, JWT + bcryptjs, Socket.IO (`transports: ['polling']`), Multer (MemoryStorage) + Cloudinary, Nodemailer
- **Deployment:** Vercel Serverless (Frontend + Backend)

## Core Features Implemented
1. **Auth & Server-Side RBAC:** JWT login, bcrypt password hashing, Customer / Provider / Admin roles, Admin signup protected via `ADMIN_INVITE_CODE`, ownership checks on every protected route.
2. **Provider Verification & Uploads:** Multer + Cloudinary document upload (`memoryStorage` for Vercel), Admin document inspection modal, green Verified badge.
3. **Booking Lifecycle & Immutable History:** Sequential tracking IDs (`SH-2026-0001`), strict state transitions (`Requested -> Accepted -> On the way -> In Progress -> Completed / Cancelled`), slot conflict prevention, and append-only `statusHistory`.
4. **Real-Time Alerts & Stored Notifications:** JWT-authenticated Socket.IO polling + MongoDB `Notification` model with unread count and mark-as-read.
5. **Simulated Sahulat Wallet & Idempotency:** Atomic wallet balance deduction protected by unique `idempotencyKey`, plus printable Receipt page with QR code linking to public tracking (`/track/:trackingNumber`).
6. **Admin Console:** Left-sidebar marketplace console with analytics by status/category/area, simulated revenue, search & filters, CSV export, provider approvals, and support tickets.

## Seeded Demo Accounts (Password: `Password123`)
- **Customer:** `customer@sahulat.pk`
- **Provider:** `provider@sahulat.pk`
- **Admin:** `admin@sahulat.pk`
- **Admin Invite Code:** `SAHULAT2026`

## Local Setup
1. **Backend:**
   ```bash
   cd backend
   npm install
   # Configure .env using .env.example
   npm run seed
   npm start