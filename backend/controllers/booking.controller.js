import Booking from "../models/Booking.js";
import Room from "../models/Room.js";
import { isRoomFree } from "../services/room.service.js";
import { parseDate, nightsBetween } from "../utils/helpers.js";
import { emitToHotel, emitToRoom } from "../realtime/socket.js";

const validateDates = (checkInDate, checkOutDate) => {
  const ci = parseDate(checkInDate);
  const co = parseDate(checkOutDate);
  if (!ci || !co) return { error: "Valid check-in and check-out dates required" };
  if (co <= ci) return { error: "Check-out must be after check-in" };
  const today = parseDate(new Date());
  if (ci < today) return { error: "Check-in cannot be in the past" };
  return { ci, co };
};

// POST /api/bookings/check-availability
export const checkAvailability = async (req, res) => {
  const { room, checkInDate, checkOutDate } = req.body;
  const { ci, co, error } = validateDates(checkInDate, checkOutDate);
  if (error) return res.status(400).json({ success: false, message: error });
  const doc = await Room.findById(room);
  if (!doc || !doc.isAvailable) return res.json({ success: true, isAvailable: false });
  res.json({ success: true, isAvailable: await isRoomFree(doc._id, ci, co) });
};

// POST /api/bookings/book
export const createBooking = async (req, res) => {
  const { room, checkInDate, checkOutDate, guests, paymentMethod } = req.body;
  const { ci, co, error } = validateDates(checkInDate, checkOutDate);
  if (error) return res.status(400).json({ success: false, message: error });
  const g = Number(guests);
  if (!Number.isInteger(g) || g < 1 || g > 10)
    return res.status(400).json({ success: false, message: "Guests must be between 1 and 10" });

  const doc = await Room.findById(room);
  if (!doc || !doc.isAvailable) return res.status(404).json({ success: false, message: "Room not available" });
  if (!(await isRoomFree(doc._id, ci, co)))
    return res.status(409).json({ success: false, message: "Room is not available for these dates" });

  const booking = await Booking.create({
    user: req.user._id,
    room: doc._id,
    hotel: doc.hotel,
    checkInDate: ci,
    checkOutDate: co,
    guests: g,
    totalPrice: doc.pricePerNight * nightsBetween(ci, co),
    paymentMethod: paymentMethod === "Stripe" ? "Stripe" : "Pay At Hotel",
  });
  // real-time: owner dashboard gets a live notification, room page watchers refresh availability
  emitToHotel(doc.hotel, "booking:new", {
    bookingId: booking._id, roomId: doc._id, roomType: doc.roomType, guestName: req.user.username,
    guests: g, checkInDate: ci, checkOutDate: co, totalPrice: booking.totalPrice,
  });
  emitToRoom(doc._id, "room:availability", { roomId: doc._id, checkInDate: ci, checkOutDate: co, booked: true });

  res.status(201).json({ success: true, message: "Booking created successfully", booking });
};

// GET /api/bookings/user
export const getUserBookings = async (req, res) => {
  const bookings = await Booking.find({ user: req.user._id })
    .populate("room hotel")
    .sort({ createdAt: -1 });
  res.json({ success: true, bookings });
};

// PATCH /api/bookings/:id/cancel
export const cancelBooking = async (req, res) => {
  const b = await Booking.findOne({ _id: req.params.id, user: req.user._id });
  if (!b) return res.status(404).json({ success: false, message: "Booking not found" });
  if (b.status === "cancelled") return res.json({ success: true, message: "Already cancelled" });
  if (b.checkInDate <= parseDate(new Date()))
    return res.status(400).json({ success: false, message: "Cannot cancel after check-in" });
  b.status = "cancelled";
  await b.save();
  emitToHotel(b.hotel, "booking:cancelled", { bookingId: b._id, roomId: b.room, guestName: req.user.username });
  emitToRoom(b.room, "room:availability", { roomId: b.room, checkInDate: b.checkInDate, checkOutDate: b.checkOutDate, booked: false });
  res.json({ success: true, message: "Booking cancelled", booking: b });
};

// GET /api/bookings/hotel  (owner dashboard — shape matches dashboardDummyData)
export const getHotelBookings = async (req, res) => {
  const bookings = await Booking.find({ hotel: req.hotel._id })
    .populate("room hotel")
    .populate("user", "username email image")
    .sort({ createdAt: -1 });
  const active = bookings.filter((b) => b.status !== "cancelled");
  res.json({
    success: true,
    dashboardData: {
      totalBookings: active.length,
      totalRevenue: active.reduce((s, b) => s + b.totalPrice, 0),
      bookings,
    },
  });
};
