# Hotel Booking — AI-integrated backend

Node.js + Express 5 + MongoDB (Mongoose) · **self-hosted email-OTP auth + RBAC** · Socket.IO real-time · Cloudinary uploads · Gemini AI

## Setup
```bash
npm install
cp .env.example .env        # fill it (see below)
npm run seed:admin          # creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev                 # http://localhost:5000
```
Generate secrets: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` (run twice: `JWT_ACCESS_SECRET`, `OTP_SECRET`).
The server refuses to start if these are missing/short.

**Email:** with `SMTP_HOST` empty (development) every email — OTPs included — is printed in the server console, so you can test without SMTP.
For real emails use Gmail: enable 2-step verification → create an *App password* → `SMTP_USER` / `SMTP_PASS`. SMTP is mandatory in production.

## Auth flows (all email-OTP based)
| Flow | Steps |
|---|---|
| **Register** | `GET /auth/captcha` → `POST /auth/register` (name, email, password, captcha) → OTP emailed → `POST /auth/verify-email` → logged in + welcome mail |
| **Login** | `POST /auth/login` (email, password, captcha) → OTP emailed → `POST /auth/login/verify` → logged in + **"new sign-in" notification email** (time, IP, device). Set `LOGIN_OTP_REQUIRED=false` to skip the OTP step |
| **Forgot / reset password** | `POST /auth/forgot-password` (email, captcha) → OTP → `POST /auth/reset-password` (email, otp, newPassword) → all sessions revoked + "password changed" mail |
| **Change password** | `POST /auth/change-password/request` (currentPassword) → OTP → `POST /auth/change-password/confirm` (currentPassword, newPassword, otp) → other devices signed out, this one stays |
| **Session** | `GET /auth/me`, `POST /auth/refresh` (rotation), `POST /auth/logout`, `POST /auth/logout-all`, `POST /auth/resend-otp` |

Tokens: 15-min access JWT (`at` cookie) + 7-day opaque refresh token (`rt` cookie, only sent to `/api/auth/*`, stored hashed, rotated on every use). Both are httpOnly. `Authorization: Bearer` also works for Postman.

### Security built in
- Passwords: bcrypt (cost 12), 8–64 chars with a letter + number.
- OTP: 6 digits, HMAC-hashed in DB, 10-min expiry, single use, **5 attempts then burned** (atomic), 60s resend cooldown, 5 sends/hour.
- Captcha: self-hosted SVG, single-use, 5-min expiry, required on register/login/forgot-password (can only be disabled outside production).
- Login: generic error for wrong email/password (+ equal timing), account lock for 15 min after 5 failures, unverified accounts can't log in, admin can disable accounts (sessions killed instantly).
- Forgot-password / resend never reveal whether an email exists.
- A password change invalidates every older access token (`pv` claim) and all refresh tokens.
- Inputs must be strings (blocks NoSQL-injection objects), rate limits on all auth routes, helmet, CORS with credentials, unverified sign-ups auto-deleted after 24h.

## RBAC
Roles → permissions are defined in one file: `config/rbac.js`. Routes ask for a *permission* (`authorize("room:create")`), never a role name.

| | user | hotelOwner | admin |
|---|:-:|:-:|:-:|
| Book / cancel / view own bookings, AI recommendations | ✅ | ✅ | – |
| Register a hotel (becomes `hotelOwner`) | ✅ | ✅ | – |
| Create / update / delete rooms, hotel bookings dashboard, AI description + insights | – | ✅ (own hotel) | – |
| Admin: stats, list/search users, change roles, enable/disable users, all hotels & bookings | – | – | ✅ |

Admins can't change their own role/status and the last admin can't be demoted. Role is read from the DB on every request, so changes apply instantly. Nobody can self-assign `admin` through the API — use `npm run seed:admin`.

## API
Auth, user, hotels, rooms, bookings and AI endpoints are listed in `routes/index.js` (one line per route with its permission). Admin: `GET /api/admin/stats|users|hotels|bookings`, `PATCH /api/admin/users/:id/role|status`.
Booking/room/AI behaviour is unchanged from before (see below).

### AI (rate-limited 15/min/IP)
`/ai/search` (natural language → filters → rooms) · `/ai/chat` (grounded concierge, RAG) · `/ai/generate-description` (owner) · `/ai/recommendations` (user) · `/ai/owner-insights` (owner). Model output is whitelisted/clamped, user text is treated as data, and with no `GEMINI_API_KEY` AI routes return 503 while the rest works.

### Real-time (Socket.IO, same port)
Cookie-authenticated (anonymous allowed). `booking:new|cancelled` → that hotel's owner only · `room:availability` → watchers of a room (`room:watch`) · `room:created|updated|deleted` → everyone · `chat:send` → streamed reply (`chat:chunk` … `chat:done`).

## Tests
```bash
npm run smoke              # no DB: routing, guards, validation, forged JWT
npm run test:socket        # no DB: real-time rooms/broadcasts
MONGODB_URI=mongodb://127.0.0.1:27017/hotel-booking-test npm run test:integration
```
`test:integration` runs **63 end-to-end checks** against a real MongoDB (registration, OTP, brute-force burn, captcha, lockout, refresh rotation, RBAC, admin, bookings, reset/change password, session revocation). It **drops the database**, so it refuses any DB name that doesn't end in `-test`.
(If you run it on a Mongo-compatible server without TTL indexes, add `NO_TTL_INDEXES=1`; real MongoDB doesn't need it.)

## Structure
```
app.js · server.js · config/ (db, auth, rbac, cloudinary) · models/ (User, Otp, Captcha, RefreshToken, Hotel, Room, Booking)
middleware/ (auth+RBAC, upload, error) · controllers/ (auth, admin, user, hotel, room, booking, ai)
services/ (otp, mail, captcha, token, room, ai, chat) · realtime/socket.js · routes/index.js
scripts/ (seed-admin, smoke, socket-test, integration-test) · frontend-integration/ (see wiring-guide.md)
```

## Not included yet
- Stripe / "Pay Now" (bookings store `paymentMethod` + `isPaid`, no gateway).
- Booking-confirmation emails (the mail service is ready: add a template in `services/mail.service.js`).
- Behind more than one server instance, Socket.IO needs the Redis adapter.
- Deploying frontend and API on different domains: set `COOKIE_SAMESITE=none` (HTTPS required) and `CLIENT_URL` to the frontend origin.
- Existing Clerk-created data isn't migrated (users register again); old `Hotel.owner` / `Booking.user` string ids don't match the new ObjectIds.
