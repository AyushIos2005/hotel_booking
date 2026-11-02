import crypto from "crypto";
import jwt from "jsonwebtoken";
import RefreshToken from "../models/RefreshToken.js";
import User from "../models/User.js";
import { authConfig as cfg } from "../config/auth.js";
import { HttpError } from "../utils/helpers.js";

const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");

export const signAccessToken = (user) =>
  // pv = "password version": any password change invalidates every access token issued before it, exactly
  jwt.sign({ sub: String(user._id), pv: user.passwordChangedAt ? user.passwordChangedAt.getTime() : 0 }, cfg.accessSecret, { expiresIn: cfg.accessTtlSeconds, algorithm: "HS256" });

export const verifyAccessToken = (token) => jwt.verify(token, cfg.accessSecret, { algorithms: ["HS256"] });

const baseCookie = () => ({ httpOnly: true, secure: cfg.cookieSecure, sameSite: cfg.cookieSameSite });

export const setAuthCookies = (res, access, refresh) => {
  res.cookie("at", access, { ...baseCookie(), path: "/", maxAge: cfg.accessTtlSeconds * 1000 });
  // refresh cookie is only ever sent to /api/auth/* endpoints
  res.cookie("rt", refresh, { ...baseCookie(), path: "/api/auth", maxAge: cfg.refreshTtlSeconds * 1000 });
};

export const clearAuthCookies = (res) => {
  res.clearCookie("at", { ...baseCookie(), path: "/" });
  res.clearCookie("rt", { ...baseCookie(), path: "/api/auth" });
};

export const clientMeta = (req) => ({
  ip: req.ip || req.socket?.remoteAddress || "unknown",
  userAgent: String(req.get("user-agent") || "unknown").slice(0, 200),
});

/** Create access + refresh tokens and set cookies. Keeps at most N sessions per user. */
export const issueSession = async (req, res, user) => {
  const refresh = crypto.randomBytes(48).toString("base64url");
  await RefreshToken.create({
    user: user._id, tokenHash: sha256(refresh), ...clientMeta(req),
    expiresAt: new Date(Date.now() + cfg.refreshTtlSeconds * 1000),
  });

  const sessions = await RefreshToken.find({ user: user._id }).sort({ createdAt: -1 }).skip(cfg.maxSessionsPerUser).select("_id");
  if (sessions.length) await RefreshToken.deleteMany({ _id: { $in: sessions.map((s) => s._id) } });

  setAuthCookies(res, signAccessToken(user), refresh);
};

/** Refresh-token rotation: old token is consumed, a new pair is issued. */
export const rotateSession = async (req, res) => {
  const rt = req.cookies?.rt;
  if (!rt || typeof rt !== "string") throw new HttpError(401, "No session");
  const doc = await RefreshToken.findOneAndDelete({ tokenHash: sha256(rt), expiresAt: { $gt: new Date() } });
  if (!doc) { clearAuthCookies(res); throw new HttpError(401, "Session expired, please log in again"); }
  const user = await User.findById(doc.user);
  if (!user || !user.isActive || !user.isVerified) { clearAuthCookies(res); throw new HttpError(401, "Session expired, please log in again"); }
  await issueSession(req, res, user);
  return user;
};

export const revokeCurrentSession = async (req) => {
  const rt = req.cookies?.rt;
  if (typeof rt === "string") await RefreshToken.deleteOne({ tokenHash: sha256(rt) });
};

export const revokeAllSessions = (userId) => RefreshToken.deleteMany({ user: userId });
