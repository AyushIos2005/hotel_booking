import Hotel from "../models/Hotel.js";
import Room from "../models/Room.js";
import Booking from "../models/Booking.js";
import { findRooms } from "../services/room.service.js";
import { prepareChat } from "../services/chat.service.js";
import {
  generateJSON, generateText, parseSearchQuery, slimRooms,
} from "../services/ai.service.js";
import { AMENITIES, ROOM_TYPES, normalizeAmenities, MS_PER_DAY } from "../utils/helpers.js";

const clip = (s, n) => String(s || "").trim().slice(0, n);
const knownCities = () => Hotel.distinct("city");

// ---------------------------------------------------------------------------
// POST /api/ai/search   { query: "romantic stay in Dubai under 300 with pool next weekend" }
// -> structured filters + matching rooms (frontend can also prefill Hero form from `filters`)
// ---------------------------------------------------------------------------
export const aiSearch = async (req, res) => {
  const query = clip(req.body.query, 300);
  if (query.length < 3) return res.status(400).json({ success: false, message: "Please describe what you are looking for" });

  const filters = await parseSearchQuery(query, await knownCities());
  const rooms = await findRooms({ ...filters, limit: 30 });
  res.json({ success: true, filters, count: rooms.length, rooms });
};

// ---------------------------------------------------------------------------
// POST /api/ai/chat   { message, history: [{role:'user'|'model', text}] }
// Non-streaming fallback. Live streaming version = socket event "chat:send".
// ---------------------------------------------------------------------------
export const aiChat = async (req, res) => {
  const prepared = await prepareChat({ message: req.body.message, history: req.body.history });
  if (!prepared) return res.status(400).json({ success: false, message: "Message required" });
  const reply = await generateText({ system: prepared.system, contents: prepared.contents });
  res.json({ success: true, reply, filters: prepared.filters, rooms: prepared.rooms });
};

// ---------------------------------------------------------------------------
// POST /api/ai/generate-description  (owner)  { roomType, amenities, pricePerNight }
// ---------------------------------------------------------------------------
export const generateRoomDescription = async (req, res) => {
  const { roomType, pricePerNight } = req.body;
  if (!ROOM_TYPES.includes(roomType)) return res.status(400).json({ success: false, message: "Valid room type required" });
  const amenities = normalizeAmenities(req.body.amenities);

  const out = await generateJSON({
    system: `You write hotel room listings. Return ONLY JSON: {"tagline": string (max 8 words), "description": string (50-80 words, warm, factual)}.
Only mention amenities given. Do not invent size, view, location or awards.`,
    contents: `Hotel: ${req.hotel.name}, ${req.hotel.city}\nRoom type: ${roomType}\nAmenities: ${amenities.join(", ") || "none listed"}\nPrice per night: ₹${Number(pricePerNight) || "n/a"}`,
    temperature: 0.7,
  });
  res.json({ success: true, tagline: clip(out.tagline, 80), description: clip(out.description, 600) });
};

// ---------------------------------------------------------------------------
// GET /api/ai/recommendations  (logged-in) — personalised from recent searches + past stays
// ---------------------------------------------------------------------------
export const getRecommendations = async (req, res) => {
  const past = await Booking.find({ user: req.user._id }).populate("hotel", "city").populate("room", "roomType").lean();
  const cities = [...new Set([...req.user.recentSearchedCities, ...past.map((b) => b.hotel?.city)].filter(Boolean))];
  const pastBookedRoomIds = new Set(past.map((b) => String(b.room?._id)));

  let rooms = [];
  for (const city of cities) rooms.push(...(await findRooms({ city, limit: 6 })));
  if (!rooms.length) rooms = await findRooms({ sort: "newest", limit: 6 });
  const seen = new Set();
  rooms = rooms.filter((r) => !seen.has(String(r._id)) && seen.add(String(r._id))).slice(0, 6);

  let reasons = {};
  if (process.env.GEMINI_API_KEY && rooms.length) {
    try {
      reasons = await generateJSON({
        system: `For each room write ONE short reason (max 14 words) why this guest might like it, using only the provided facts.
Return ONLY JSON: {"<roomId>": "<reason>", ...}`,
        contents: JSON.stringify({
          guest: { recentSearches: req.user.recentSearchedCities, pastRoomTypes: past.map((b) => b.room?.roomType).filter(Boolean) },
          rooms: slimRooms(rooms),
        }),
        temperature: 0.5,
      });
    } catch { /* recommendations still work without AI reasons */ }
  }

  res.json({
    success: true,
    recommendations: rooms.map((r) => ({
      ...r,
      reason: clip(reasons[String(r._id)], 120) || null,
      previouslyBooked: pastBookedRoomIds.has(String(r._id)),
    })),
  });
};

// ---------------------------------------------------------------------------
// GET /api/ai/owner-insights  (owner) — bookings/revenue/occupancy + pricing tips
// ---------------------------------------------------------------------------
export const getOwnerInsights = async (req, res) => {
  const DAYS = 90;
  const since = new Date(Date.now() - DAYS * MS_PER_DAY);
  const rooms = await Room.find({ hotel: req.hotel._id }).lean();
  if (!rooms.length) return res.json({ success: true, summary: "Add your first room to start getting insights.", insights: [], pricingSuggestions: [] });

  const bookings = await Booking.find({ hotel: req.hotel._id, createdAt: { $gte: since } }).lean();
  const market = await Room.aggregate([
    { $lookup: { from: "hotels", localField: "hotel", foreignField: "_id", as: "h" } },
    { $unwind: "$h" },
    { $match: { "h.city": req.hotel.city, hotel: { $ne: req.hotel._id } } },
    { $group: { _id: "$roomType", avgPrice: { $avg: "$pricePerNight" }, rooms: { $sum: 1 } } },
  ]);

  const perRoom = rooms.map((r) => {
    const bs = bookings.filter((b) => String(b.room) === String(r._id));
    const live = bs.filter((b) => b.status !== "cancelled");
    const nights = live.reduce((s, b) => s + Math.round((b.checkOutDate - b.checkInDate) / MS_PER_DAY), 0);
    return {
      roomId: String(r._id), roomType: r.roomType, pricePerNight: r.pricePerNight, isAvailable: r.isAvailable,
      bookings: live.length, cancelled: bs.length - live.length, nightsBooked: nights,
      occupancyPct: Math.min(100, Math.round((nights / DAYS) * 100)),
      revenue: live.reduce((s, b) => s + b.totalPrice, 0),
    };
  });

  const stats = { city: req.hotel.city, windowDays: DAYS, perRoom, cityMarketAvgPriceByRoomType: market.map((m) => ({ roomType: m._id, avgPrice: Math.round(m.avgPrice), comparableRooms: m.rooms })) };

  const out = await generateJSON({
    system: `You are a revenue analyst for a small hotel. From the stats, return ONLY JSON:
{"summary": string (2 sentences),
 "insights": [{"title": string, "detail": string, "priority": "high"|"medium"|"low"}] (max 4),
 "pricingSuggestions": [{"roomId": string, "suggestedPrice": number, "reason": string}] (max 3)}
Rules: base everything on the numbers given, never invent data, keep suggestedPrice within ±25% of current price.
If data is thin (few bookings) say so instead of guessing.`,
    contents: JSON.stringify(stats),
    temperature: 0.3,
  });

  const byId = Object.fromEntries(rooms.map((r) => [String(r._id), r]));
  const pricingSuggestions = (out.pricingSuggestions || [])
    .filter((s) => byId[s.roomId] && Number(s.suggestedPrice) > 0)
    .map((s) => {
      const cur = byId[s.roomId].pricePerNight;
      const price = Math.round(Math.min(cur * 1.25, Math.max(cur * 0.75, Number(s.suggestedPrice))));
      return { roomId: s.roomId, roomType: byId[s.roomId].roomType, currentPrice: cur, suggestedPrice: price, reason: clip(s.reason, 200) };
    });

  res.json({
    success: true,
    summary: clip(out.summary, 400),
    insights: (out.insights || []).slice(0, 4).map((i) => ({
      title: clip(i.title, 80), detail: clip(i.detail, 300),
      priority: ["high", "medium", "low"].includes(i.priority) ? i.priority : "low",
    })),
    pricingSuggestions,
    stats: perRoom,
  });
};
