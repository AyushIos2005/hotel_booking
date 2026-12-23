import crypto from "crypto";
import Otp from "../models/Otp.js";
import { authConfig as cfg } from "../config/auth.js";
import { HttpError } from "../utils/helpers.js";
import { sendMail, otpMail } from "./mail.service.js";

export const generateCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");

export const hashCode = (code, email, purpose) =>
  crypto.createHmac("sha256", cfg.otpSecret).update(`${email}|${purpose}|${code}`).digest("hex");

const safeEqual = (a, b) => {
  const x = Buffer.from(a); const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** Create + email a fresh OTP. Enforces 60s cooldown and max 5 sends/hour per email+purpose. */
export const sendOtp = async ({ email, purpose, name }) => {
  const now = Date.now();
  const existing = await Otp.findOne({ email, purpose });

  let windowStart = new Date(now);
  let sendCount = 1;
  if (existing) {
    const wait = Math.ceil((existing.lastSentAt.getTime() + cfg.otpResendCooldownSeconds * 1000 - now) / 1000);
    if (wait > 0) throw new HttpError(429, `Please wait ${wait}s before requesting another code`);
    if (now - existing.windowStart.getTime() < 3600_000) {
      if (existing.sendCount >= cfg.otpMaxSendsPerHour) throw new HttpError(429, "Too many codes requested. Try again in an hour");
      windowStart = existing.windowStart;
      sendCount = existing.sendCount + 1;
    }
  }

  const code = generateCode();
  const expiresAt = new Date(now + cfg.otpTtlMinutes * 60_000);
  await Otp.findOneAndUpdate(
    { email, purpose },
    {
      codeHash: hashCode(code, email, purpose), attempts: 0, expiresAt,
      lastSentAt: new Date(now), windowStart, sendCount,
      purgeAt: new Date(Math.max(expiresAt.getTime(), windowStart.getTime() + 3600_000)),
    },
    { upsert: true }
  );

  try {
    await sendMail({ to: email, ...otpMail({ name, code, purpose }) });
  } catch (e) {
    await Otp.deleteOne({ email, purpose }); // don't leave an OTP the user never received
    console.error("OTP mail failed:", e.message);
    throw e instanceof HttpError ? e : new HttpError(503, "Could not send the verification email. Try again shortly");
  }
};

/** Atomically burns one attempt, then checks the code. Throws HttpError(400) on any failure. */
export const verifyOtp = async ({ email, purpose, code }) => {
  const bad = new HttpError(400, "Invalid or expired code. Request a new one if needed");
  if (!/^\d{6}$/.test(code)) throw bad;

  const doc = await Otp.findOneAndUpdate(
    { email, purpose, expiresAt: { $gt: new Date() }, attempts: { $lt: cfg.otpMaxAttempts } },
    { $inc: { attempts: 1 } },
    { returnDocument: "after" }
  );
  if (!doc) throw bad;
  if (!safeEqual(doc.codeHash, hashCode(code, email, purpose))) throw bad;
  const { deletedCount } = await Otp.deleteOne({ _id: doc._id }); // single use
  if (!deletedCount) throw bad; // a parallel request consumed it first
};

export const hasPendingOtp = (email, purpose) =>
  Otp.exists({ email, purpose, expiresAt: { $gt: new Date() } });
