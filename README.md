# 🏨 QuickStay — Hotel Booking & Management Platform

**QuickStay** is a full-stack hotel booking and management platform built using the MERN stack. It allows users to discover hotels, explore rooms, make bookings, and manage their reservations, while hotel owners can manage their properties through a dedicated dashboard.

The platform includes custom Role-Based Access Control (RBAC), OTP-based authentication, AI-powered features, real-time updates, and secure session management.

---

## ✨ Key Features

### 👤 User Features
- User registration and login with email OTP verification.
- Secure authentication and session management.
- Browse available rooms and hotel listings.
- View detailed room information.
- Check room availability.
- Book and cancel reservations.
- View personal booking history.
- AI-powered room recommendations.
- AI chatbot for travel assistance.
- Manage user profile and password.

### 🏨 Hotel Owner Features
- Hotel registration and partner approval workflow.
- Dedicated hotel owner dashboard.
- Add and manage rooms.
- Upload room images.
- Update room availability.
- View hotel bookings.
- AI-generated room descriptions.
- AI-powered owner insights.

### 🛡️ Admin Features
- Dedicated admin access.
- Manage users and user roles.
- Enable or disable user accounts.
- View platform statistics.
- Manage hotels and bookings.
- Review and approve partner applications.
- Permission-based administrative access.

### 🔐 Security Features
- Custom Role-Based Access Control (RBAC).
- JWT access and refresh token authentication.
- HTTP-only authentication cookies.
- Refresh token rotation.
- Bcrypt password hashing.
- Email OTP verification.
- CAPTCHA protection.
- Login attempt protection and account lockout.
- API rate limiting.
- Helmet security headers.
- CORS configuration.
- Session revocation.
- Backend permission enforcement.

### 🤖 AI Integration
- AI-powered room search.
- AI chatbot with contextual responses.
- Personalized room recommendations.
- AI-generated room descriptions.
- Hotel owner insights.

### ⚡ Real-Time Features
- Socket.IO integration.
- Real-time booking notifications.
- Room availability updates.
- Room creation and update events.
- Streaming AI chat responses.

---

## 🧰 Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite |
| Styling | Tailwind CSS 4 |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JWT, OTP, Custom RBAC |
| Real-time | Socket.IO |
| AI | Google Gemini API |
| Image Storage | Cloudinary |
| Email | Nodemailer |
| Security | Helmet, bcrypt, Express Rate Limit |
| Routing | React Router |
| HTTP Client | Axios |

---

## 🏗️ Project Architecture

```text
QuickStay/
│
├── backend/
│   ├── config/
│   │   ├── db.js
│   │   ├── auth.js
│   │   ├── rbac.js
│   │   └── cloudinary.js
│   │
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── admin.controller.js
│   │   ├── hotel.controller.js
│   │   ├── room.controller.js
│   │   ├── booking.controller.js
│   │   ├── user.controller.js
│   │   └── ai.controller.js
│   │
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── realtime/
│   ├── scripts/
│   ├── tests/
│   ├── app.js
│   ├── server.js
│   ├── package.json
│   └── .env.example
│
├── Hotel-Booking/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── api/
│   │   ├── assets/
│   │   └── App.jsx
│   │
│   ├── package.json
│   ├── vite.config.js
│   └── .env.example
│
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites

Make sure you have installed:

- Node.js (LTS recommended)
- MongoDB
- npm
- Git

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd QuickStay
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file using the example:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Configure your environment variables.

### 3. Backend Environment Variables

```env
PORT=5000
NODE_ENV=development

CLIENT_URL=http://localhost:5173

MONGODB_URI=mongodb://127.0.0.1:27017/quickstay

JWT_ACCESS_SECRET=your_secure_random_secret
OTP_SECRET=your_secure_otp_secret

LOGIN_OTP_REQUIRED=true
CAPTCHA_ENABLED=true

COOKIE_SAMESITE=lax
COOKIE_SECURE=false

SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
MAIL_FROM=

ADMIN_EMAIL=
ADMIN_PASSWORD=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

GEMINI_API_KEY=
GEMINI_MODEL=
```

**Important:**
- Generate strong random values for JWT and OTP secrets.
- Never commit `.env` files.
- Configure SMTP for production email delivery.
- Configure Cloudinary for image uploads.
- Configure Gemini API credentials to enable AI functionality.

### 4. Create the First Admin

```bash
npm run seed:admin
```

The first admin account is created using `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

### 5. Start Backend Server

```bash
npm run dev
```

Backend API:

```text
http://localhost:5000
```

Health Check:

```text
http://localhost:5000/api/health
```

---

## 💻 Frontend Setup

Open a new terminal:

```bash
cd Hotel-Booking
npm install
```

Create the frontend `.env` file:

```env
VITE_API_URL=http://localhost:5000/api
VITE_SUPPORT_EMAIL=support@quickstay.com
```

Start the frontend:

```bash
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

---

## 🔑 Role-Based Access Control (RBAC)

QuickStay uses a custom permission-based RBAC implementation instead of relying on an external authentication provider for authorization.

Roles and permissions are centrally defined in:

```text
backend/config/rbac.js
```

### Supported Roles

| Permission / Feature | User | Hotel Owner | Admin |
|---|:---:|:---:|:---:|
| Browse Rooms | ✅ | ✅ | — |
| Create Bookings | ✅ | ✅ | — |
| Manage Own Bookings | ✅ | ✅ | — |
| Register Hotel | ✅ | ✅ | ✅ |
| Manage Rooms | — | ✅ | ✅ |
| Manage Hotel Bookings | — | ✅ | ✅ |
| AI Recommendations | ✅ | ✅ | — |
| Admin Management | — | — | ✅ |
| Manage Partner Applications | — | — | ✅ |

Authorization is enforced on the backend through middleware. Frontend role checks are used for UI visibility and navigation, not as a replacement for backend security.

---

## 🔌 API Overview

All API routes are prefixed with:

```text
/api
```

| Module | Endpoint | Purpose |
|---|---|---|
| Auth | `/auth/register` | Register user |
| Auth | `/auth/login` | Login |
| Auth | `/auth/verify-email` | Verify registration OTP |
| Auth | `/auth/login/verify` | Verify login OTP |
| Auth | `/auth/refresh` | Refresh session |
| Auth | `/auth/logout` | Logout |
| Auth | `/auth/me` | Current user |
| Hotels | `/hotels` | Register hotel |
| Hotels | `/hotels/mine` | Get own hotel |
| Rooms | `/rooms` | Browse rooms |
| Rooms | `/rooms/owner` | Owner rooms |
| Bookings | `/bookings/book` | Create booking |
| Bookings | `/bookings/user` | User bookings |
| Bookings | `/bookings/hotel` | Hotel bookings |
| AI | `/ai/search` | AI room search |
| AI | `/ai/chat` | AI chatbot |
| AI | `/ai/recommendations` | Recommendations |
| Admin | `/admin/stats` | Admin statistics |
| Admin | `/admin/users` | Manage users |

See `backend/routes/index.js` for the complete route definitions and required permissions.

---

## 🧪 Testing

Backend includes automated tests and test scripts.

Run backend tests:

```bash
npm test
```

Run smoke tests:

```bash
npm run smoke
```

Run Socket.IO tests:

```bash
npm run test:socket
```

Run integration tests:

```bash
MONGODB_URI=mongodb://127.0.0.1:27017/hotel-booking-test npm run test:integration
```

**Note:** Integration tests use a dedicated test database and drop its data. Never point them at a production or development database.

Frontend checks:

```bash
npm run lint
npm run build
```

---

## 🔒 Security Notes

- Use HTTPS in production.
- Use strong JWT and OTP secrets.
- Keep API keys and credentials private.
- Configure production cookie settings.
- Restrict CORS to trusted frontend origins.
- Use a secure MongoDB deployment.
- Configure SMTP before enabling production email workflows.
- Keep dependencies updated.

---

## ⚙️ Current Limitations

- Online payment gateway integration is not included yet.
- Booking confirmation emails are not fully implemented.
- Multi-instance Socket.IO deployment requires a Redis adapter.
- Existing Clerk-created user data is not automatically migrated to the custom authentication system.

---

## 🔮 Future Improvements

- Stripe or Razorpay payment integration.
- Booking confirmation and cancellation emails.
- Advanced analytics dashboard.
- Automated deployment pipeline.
- Redis-backed Socket.IO scaling.
- More comprehensive end-to-end testing.

---

## 👨‍💻 Author

**Ayush Verma**

Full-Stack Developer | MERN Stack

---

## 📄 License

This project is developed as a full-stack hotel booking and management application. Add an appropriate open-source license before distributing it publicly.

---

**QuickStay — Find Your Stay. Make It Memorable.** 🏨
