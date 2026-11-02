import mongoose from "mongoose";

export const OTP_PURPOSES = ["register", "login", "reset", "change-password"];

const otpSchema = new mongoose.Schema({
  email: { type: String, required: true },
  purpose: { type: String, enum: OTP_PURPOSES, required: true },
  codeHash: { type: String, required: true }, // HMAC, never the plain code
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },  // code validity
  lastSentAt: { type: Date, required: true },
  windowStart: { type: Date, required: true }, // hourly send-cap window
  sendCount: { type: Number, default: 1 },
  purgeAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } }, // doc cleanup (TTL)
});
otpSchema.index({ email: 1, purpose: 1 }, { unique: true });

export default mongoose.model("Otp", otpSchema);
