import Room from "../models/Room.js";
import Booking from "../models/Booking.js";
import { uploadBuffer } from "../config/cloudinary.js";
import { findRooms } from "../services/room.service.js";
import { normalizeAmenities, ROOM_TYPES } from "../utils/helpers.js";
import { emitToAll } from "../realtime/socket.js";

// POST /api/rooms  (owner, multipart: images[] + roomType, pricePerNight, amenities, description?)
export const createRoom = async (req, res) => {
  const { roomType, pricePerNight, amenities, description } = req.body;
  const price = Number(pricePerNight);
  if (!ROOM_TYPES.includes(roomType) || !(price > 0))
    return res.status(400).json({ success: false, message: "Valid room type and price required" });
  if (!req.files?.length)
    return res.status(400).json({ success: false, message: "Upload at least one image" });

  const images = await Promise.all(req.files.map((f) => uploadBuffer(f.buffer)));
  const room = await Room.create({
    hotel: req.hotel._id,
    roomType,
    pricePerNight: price,
    amenities: normalizeAmenities(amenities),
    description: String(description || "").slice(0, 1200),
    images,
  });
  emitToAll("room:created", { roomId: room._id, roomType: room.roomType, pricePerNight: room.pricePerNight, hotel: req.hotel.name, city: req.hotel.city });
  res.status(201).json({ success: true, message: "Room created successfully", room });
};

// GET /api/rooms?city=&roomType=Single Bed,Double Bed&minPrice=&maxPrice=&sort=price-asc|price-desc|newest&checkIn=&checkOut=
export const getRooms = async (req, res) => {
  const { city, roomType, minPrice, maxPrice, sort, checkIn, checkOut, amenities, limit } = req.query;
  const rooms = await findRooms({
    city,
    roomTypes: roomType ? String(roomType).split(",") : [],
    minPrice: minPrice !== undefined ? Number(minPrice) : undefined,
    maxPrice: maxPrice !== undefined ? Number(maxPrice) : undefined,
    amenities: amenities ? String(amenities).split(",") : [],
    sort, checkIn, checkOut, limit,
  });
  res.json({ success: true, rooms });
};

export const getRoomById = async (req, res) => {
  const room = await Room.findById(req.params.id).populate("hotel", "name address city contact");
  if (!room) return res.status(404).json({ success: false, message: "Room not found" });
  res.json({ success: true, room });
};

// GET /api/rooms/owner
export const getOwnerRooms = async (req, res) => {
  const rooms = await Room.find({ hotel: req.hotel._id }).populate("hotel").sort({ createdAt: -1 });
  res.json({ success: true, rooms });
};

// POST /api/rooms/toggle-availability  { roomId }
export const toggleAvailability = async (req, res) => {
  const room = await Room.findOne({ _id: req.body.roomId, hotel: req.hotel._id });
  if (!room) return res.status(404).json({ success: false, message: "Room not found" });
  room.isAvailable = !room.isAvailable;
  await room.save();
  emitToAll("room:updated", { roomId: room._id, isAvailable: room.isAvailable });
  res.json({ success: true, message: "Availability updated", isAvailable: room.isAvailable });
};

// DELETE /api/rooms/:id
export const deleteRoom = async (req, res) => {
  const room = await Room.findOne({ _id: req.params.id, hotel: req.hotel._id });
  if (!room) return res.status(404).json({ success: false, message: "Room not found" });
  const active = await Booking.exists({ room: room._id, status: { $ne: "cancelled" }, checkOutDate: { $gte: new Date() } });
  if (active) return res.status(409).json({ success: false, message: "Room has upcoming bookings. Mark it unavailable instead." });
  await room.deleteOne();
  emitToAll("room:deleted", { roomId: room._id });
  res.json({ success: true, message: "Room deleted" });
};
