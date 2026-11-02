import User from "../models/User.js";
import Hotel from "../models/Hotel.js";
import Room from "../models/Room.js";
import Booking from "../models/Booking.js";
import { ROLES, isRole } from "../config/rbac.js";
import { HttpError, escapeRegex, asStr } from "../utils/helpers.js";
import { revokeAllSessions } from "../services/token.service.js";

const paging = (q) => {
  const limit = Math.min(Math.max(parseInt(q.limit, 10) || 20, 1), 100);
  const page = Math.max(parseInt(q.page, 10) || 1, 1);
  return { limit, page, skip: (page - 1) * limit };
};

export const listUsers = async (req, res) => {
  const { limit, page, skip } = paging(req.query);
  const q = {};
  const role = asStr(req.query.role);
  if (isRole(role)) q.role = role;
  const search = asStr(req.query.search).trim().slice(0, 60);
  if (search) { const rx = new RegExp(escapeRegex(search), "i"); q.$or = [{ username: rx }, { email: rx }]; }
  const [users, total] = await Promise.all([
    User.find(q).select("-recentSearchedCities").sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(q),
  ]);
  res.json({ success: true, users, page, total, pages: Math.ceil(total / limit) });
};

export const updateRole = async (req, res) => {
  const role = asStr(req.body.role);
  if (!isRole(role)) throw new HttpError(400, "Invalid role");
  if (String(req.params.id) === String(req.user._id)) throw new HttpError(400, "You cannot change your own role");
  const target = await User.findById(req.params.id);
  if (!target) throw new HttpError(404, "User not found");
  if (target.role === ROLES.ADMIN && role !== ROLES.ADMIN && (await User.countDocuments({ role: ROLES.ADMIN })) <= 1)
    throw new HttpError(400, "Cannot remove the last admin");
  target.role = role; // role is read from the DB on every request, so this takes effect immediately
  await target.save();
  res.json({ success: true, message: "Role updated", user: target });
};

export const updateStatus = async (req, res) => {
  if (typeof req.body.isActive !== "boolean") throw new HttpError(400, "isActive (boolean) required");
  if (String(req.params.id) === String(req.user._id)) throw new HttpError(400, "You cannot disable your own account");
  const upd = await User.updateOne({ _id: req.params.id }, { isActive: req.body.isActive });
  if (!upd.matchedCount) throw new HttpError(404, "User not found");
  const target = await User.findById(req.params.id);
  if (!target.isActive) await revokeAllSessions(target._id); // kick out immediately
  res.json({ success: true, message: target.isActive ? "User enabled" : "User disabled", user: target });
};

export const stats = async (_req, res) => {
  const [users, owners, hotels, rooms, bookings, revenue] = await Promise.all([
    User.countDocuments({ isVerified: true }),
    User.countDocuments({ role: ROLES.OWNER }),
    Hotel.countDocuments(),
    Room.countDocuments(),
    Booking.countDocuments({ status: { $ne: "cancelled" } }),
    Booking.aggregate([{ $match: { status: { $ne: "cancelled" } } }, { $group: { _id: null, total: { $sum: "$totalPrice" } } }]),
  ]);
  res.json({ success: true, stats: { users, owners, hotels, rooms, bookings, revenue: revenue[0]?.total || 0 } });
};

export const listHotels = async (req, res) => {
  const { limit, page, skip } = paging(req.query);
  const [hotels, total] = await Promise.all([
    Hotel.find().populate("owner", "username email").sort({ createdAt: -1 }).skip(skip).limit(limit),
    Hotel.countDocuments(),
  ]);
  res.json({ success: true, hotels, page, total, pages: Math.ceil(total / limit) });
};

export const listBookings = async (req, res) => {
  const { limit, page, skip } = paging(req.query);
  const [bookings, total] = await Promise.all([
    Booking.find().populate("user", "username email").populate("hotel", "name city").populate("room", "roomType pricePerNight")
      .sort({ createdAt: -1 }).skip(skip).limit(limit),
    Booking.countDocuments(),
  ]);
  res.json({ success: true, bookings, page, total, pages: Math.ceil(total / limit) });
};
