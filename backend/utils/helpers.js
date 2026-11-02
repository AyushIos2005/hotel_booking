export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const escapeRegex = (s = "") => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Canonical amenity names (frontend uses both "Free Wifi" and "Free WiFi" — we normalise)
export const AMENITIES = [
  "Free WiFi",
  "Free Breakfast",
  "Room Service",
  "Mountain View",
  "Pool Access",
];
export const ROOM_TYPES = ["Single Bed", "Double Bed", "Luxury Room", "Family Suite"];

export const normalizeAmenity = (a) =>
  AMENITIES.find((x) => x.toLowerCase() === String(a).trim().toLowerCase());

export const normalizeAmenities = (list) => {
  if (typeof list === "string") {
    try { list = JSON.parse(list); } catch { list = list.split(","); }
  }
  if (!Array.isArray(list)) {
    // frontend AddRoom sends { 'Free Wifi': true, ... }
    if (list && typeof list === "object") list = Object.keys(list).filter((k) => list[k]);
    else list = [];
  }
  return [...new Set(list.map(normalizeAmenity).filter(Boolean))];
};

// Parse "YYYY-MM-DD" (or ISO) into a UTC-midnight Date. Returns null if invalid.
export const parseDate = (v) => {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
};

export const nightsBetween = (checkIn, checkOut) =>
  Math.round((checkOut - checkIn) / MS_PER_DAY);

// ---- input hygiene for auth (blocks NoSQL-injection objects like {"$gt": ""}) ----
export const asStr = (v) => (typeof v === "string" ? v : "");
export const normEmail = (v) => asStr(v).trim().toLowerCase();
export const isEmail = (v) => v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
export const passwordError = (pw) => {
  if (pw.length < 8) return "Password must be at least 8 characters";
  if (pw.length > 64) return "Password must be at most 64 characters";
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return "Password must contain at least one letter and one number";
  return null;
};
