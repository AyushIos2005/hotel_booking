import Hotel from "../models/Hotel.js";
import Room from "../models/Room.js";
import Booking from "../models/Booking.js";
import { escapeRegex, normalizeAmenities, ROOM_TYPES, parseDate } from "../utils/helpers.js";

// Room ids that have an active booking overlapping [checkIn, checkOut)
export const bookedRoomIds = async (checkIn, checkOut) => {
  const ids = await Booking.distinct("room", {
    status: { $ne: "cancelled" },
    checkInDate: { $lt: checkOut },
    checkOutDate: { $gt: checkIn },
  });
  return ids;
};

export const isRoomFree = async (roomId, checkIn, checkOut) => {
  const clash = await Booking.exists({
    room: roomId,
    status: { $ne: "cancelled" },
    checkInDate: { $lt: checkOut },
    checkOutDate: { $gt: checkIn },
  });
  return !clash;
};

const SORTS = {
  "price-asc": { pricePerNight: 1 },
  "price-desc": { pricePerNight: -1 },
  newest: { createdAt: -1 },
};

/**
 * Shared room search used by GET /rooms, AI search, AI chat and recommendations.
 * filters: { city, roomTypes[], minPrice, maxPrice, amenities[], checkIn, checkOut, sort, limit }
 */
export const findRooms = async (filters = {}) => {
  const q = { isAvailable: true };

  if (filters.city) {
    const hotels = await Hotel.find({ city: new RegExp(`^${escapeRegex(filters.city)}$`, "i") }).select("_id");
    q.hotel = { $in: hotels.map((h) => h._id) };
  }

  const types = (filters.roomTypes || []).filter((t) => ROOM_TYPES.includes(t));
  if (types.length) q.roomType = { $in: types };

  const price = {};
  if (Number.isFinite(filters.minPrice)) price.$gte = filters.minPrice;
  if (Number.isFinite(filters.maxPrice)) price.$lte = filters.maxPrice;
  if (Object.keys(price).length) q.pricePerNight = price;

  const amenities = normalizeAmenities(filters.amenities || []);
  if (amenities.length) q.amenities = { $all: amenities };

  const checkIn = parseDate(filters.checkIn);
  const checkOut = parseDate(filters.checkOut);
  if (checkIn && checkOut && checkOut > checkIn) {
    const busy = await bookedRoomIds(checkIn, checkOut);
    if (busy.length) q._id = { $nin: busy };
  }

  return Room.find(q)
    .populate("hotel", "name address city contact")
    .sort(SORTS[filters.sort] || SORTS.newest)
    .limit(Math.min(Number(filters.limit) || 50, 100))
    .lean();
};
