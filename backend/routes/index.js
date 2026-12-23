import { Router } from "express";
import rateLimit from "express-rate-limit";
import { asyncHandler as h } from "../utils/helpers.js";
import { protect, optionalAuth, authorize, loadHotel } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";
import * as auth from "../controllers/auth.controller.js";
import * as admin from "../controllers/admin.controller.js";
import * as user from "../controllers/user.controller.js";
import * as hotel from "../controllers/hotel.controller.js";
import * as room from "../controllers/room.controller.js";
import * as booking from "../controllers/booking.controller.js";
import * as ai from "../controllers/ai.controller.js";
import * as newsletter from "../controllers/newsletter.controller.js";
import * as partner from "../controllers/registerPartner.controller.js";

const router = Router();
const limiter = (limit, windowMs, message) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { success: false, message } });

const authLimiter = limiter(Number(process.env.AUTH_RATE_LIMIT) || 20, 15 * 60 * 1000, "Too many attempts, please try again later");
const captchaLimiter = limiter(40, 60 * 1000, "Too many captcha requests");
const aiLimiter = limiter(15, 60 * 1000, "Too many AI requests, slow down a little");

// RBAC helpers: owner routes need the permission AND a registered hotel
const can = (...perms) => [h(protect), authorize(...perms)];
const owner = (perm) => [...can(perm), h(loadHotel)];

router.get("/health", (_req, res) => res.json({ success: true, status: "ok" }));

// ---------- auth (public, rate-limited) ----------
router.get("/auth/captcha", captchaLimiter, h(auth.getCaptcha));
router.post("/auth/register", authLimiter, h(auth.register));
router.post("/auth/verify-email", authLimiter, h(auth.verifyEmail));
router.post("/auth/login", authLimiter, h(auth.login));
router.post("/auth/login/verify", authLimiter, h(auth.verifyLogin));
router.post("/auth/resend-otp", authLimiter, h(auth.resendOtp));
router.post("/auth/forgot-password", authLimiter, h(auth.forgotPassword));
router.post("/auth/reset-password", authLimiter, h(auth.resetPassword));
router.post("/auth/refresh", limiter(200, 15 * 60 * 1000, "Too many session refreshes"), h(auth.refresh));
router.post("/auth/logout", h(auth.logout));
// ---------- auth (logged in) ----------
router.get("/auth/me", h(protect), h(auth.me));
router.post("/auth/logout-all", h(protect), h(auth.logoutAll));
router.post("/auth/change-password/request", authLimiter, ...can("profile:update"), h(auth.requestPasswordChange));
router.post("/auth/change-password/confirm", authLimiter, ...can("profile:update"), h(auth.confirmPasswordChange));

// ---------- admin (RBAC) ----------
router.get("/admin/stats", ...can("admin:stats:read"), h(admin.stats));
router.get("/admin/users", ...can("admin:users:read"), h(admin.listUsers));
router.patch("/admin/users/:id/role", ...can("admin:users:role"), h(admin.updateRole));
router.patch("/admin/users/:id/status", ...can("admin:users:status"), h(admin.updateStatus));
router.get("/admin/hotels", ...can("admin:hotels:read"), h(admin.listHotels));
router.get("/admin/bookings", ...can("admin:bookings:read"), h(admin.listBookings));

// ---------- user ----------
router.get("/user", ...can("profile:read"), h(user.getUserData));
router.post("/user/store-recent-search", ...can("profile:update"), h(user.storeRecentSearch));

// ---------- hotel ----------
router.post("/hotels", ...can("hotel:register"), h(hotel.registerHotel));
router.get("/hotels/mine", ...can("hotel:register"), h(hotel.getMyHotel));

// ---------- rooms (static paths BEFORE /:id) ----------
router.get("/rooms", h(room.getRooms));
router.get("/rooms/owner", ...owner("room:read:own"), h(room.getOwnerRooms));
router.post("/rooms", ...owner("room:create"), upload.array("images", 4), h(room.createRoom));
router.post("/rooms/toggle-availability", ...owner("room:update"), h(room.toggleAvailability));
router.get("/rooms/:id", h(room.getRoomById));
router.delete("/rooms/:id", ...owner("room:delete"), h(room.deleteRoom));

// ---------- bookings ----------
router.post("/bookings/check-availability", h(booking.checkAvailability));
router.post("/bookings/book", ...can("booking:create"), h(booking.createBooking));
router.get("/bookings/user", ...can("booking:read:own"), h(booking.getUserBookings));
router.get("/bookings/hotel", ...owner("booking:read:hotel"), h(booking.getHotelBookings));
router.patch("/bookings/:id/cancel", ...can("booking:cancel:own"), h(booking.cancelBooking));

// ---------- AI ----------
router.post("/ai/search", aiLimiter, h(ai.aiSearch));
router.post("/ai/chat", aiLimiter, h(optionalAuth), h(ai.aiChat));
router.post("/ai/generate-description", aiLimiter, ...owner("ai:owner"), h(ai.generateRoomDescription));
router.get("/ai/recommendations", aiLimiter, ...can("ai:use"), h(ai.getRecommendations));
router.get("/ai/owner-insights", aiLimiter, ...owner("ai:owner"), h(ai.getOwnerInsights));

// ---------- newsletter + partner (public, own rate limits so they don't use up login attempts) ----------
const formLimiter = () => limiter(Number(process.env.FORM_RATE_LIMIT) || 10, 15 * 60 * 1000, "Too many submissions, please try again later");
router.post("/newsletter/subscribe", formLimiter(), h(newsletter.subscribeNewsletter));
router.post("/newsletter/unsubscribe", formLimiter(), h(newsletter.unsubscribeNewsletter));
router.post("/partner/register", formLimiter(), h(partner.registerPartner));
router.get("/partner/admin", ...can("admin:partners:read"), h(partner.listPartners));
router.get("/partner/admin/:id", ...can("admin:partners:read"), h(partner.getPartner));
router.patch("/partner/admin/:id/status", ...can("admin:partners:update"), h(partner.updatePartnerStatus));

export default router;
