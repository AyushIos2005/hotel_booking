import User from "../models/User.js";
import Hotel from "../models/Hotel.js";
import { verifyAccessToken } from "../services/token.service.js";
import { can } from "../config/rbac.js";

const readToken = (req) => {
  if (req.cookies?.at) return req.cookies.at;
  const h = req.headers.authorization;
  return h?.startsWith("Bearer ") ? h.slice(7) : null; // for Postman / mobile clients
};

// returns the user, or null for anonymous; throws {status, code} for bad tokens
const authenticate = async (req) => {
  const token = readToken(req);
  if (!token) return null;
  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (e) {
    const err = new Error(e.name === "TokenExpiredError" ? "Access token expired" : "Invalid token");
    err.status = 401;
    err.code = e.name === "TokenExpiredError" ? "TOKEN_EXPIRED" : "TOKEN_INVALID";
    throw err;
  }
  const user = await User.findById(decoded.sub);
  const stale = user && (decoded.pv ?? 0) !== (user.passwordChangedAt ? user.passwordChangedAt.getTime() : 0);
  if (!user || !user.isActive || !user.isVerified || stale) {
    const err = new Error("Session no longer valid");
    err.status = 401;
    err.code = "TOKEN_INVALID";
    throw err;
  }
  return user;
};

const sendAuthError = (res, err) =>
  res.status(err.status || 401).json({ success: false, message: err.message, code: err.code });

export const protect = async (req, res, next) => {
  try {
    const user = await authenticate(req);
    if (!user) return res.status(401).json({ success: false, message: "Not authenticated", code: "NO_TOKEN" });
    req.user = user;
    next();
  } catch (err) {
    if (err.status === 401) return sendAuthError(res, err);
    next(err);
  }
};

// Anonymous allowed; a *valid* session just enriches the request
export const optionalAuth = async (req, _res, next) => {
  try { req.user = (await authenticate(req)) || undefined; } catch { /* treat bad token as anonymous */ }
  next();
};

/** RBAC gate: allow if the user's role has ANY of the given permissions. Use after protect. */
export const authorize = (...permissions) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ success: false, message: "Not authenticated" });
  if (permissions.some((p) => can(req.user.role, p))) return next();
  res.status(403).json({ success: false, message: "You do not have permission to do this", code: "FORBIDDEN" });
};

// Hotel owners also need a registered hotel (attached as req.hotel)
export const loadHotel = async (req, res, next) => {
  const hotel = await Hotel.findOne({ owner: req.user._id });
  if (!hotel) return res.status(403).json({ success: false, message: "Register your hotel first" });
  req.hotel = hotel;
  next();
};
