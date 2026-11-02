import mongoose from "mongoose";
import { ROLES } from "../config/rbac.js";

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, trim: true, maxlength: 50 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    image: { type: String, default: "" },
    role: { type: String, enum: Object.values(ROLES), default: ROLES.USER },
    isVerified: { type: Boolean, default: false },   // email confirmed via OTP
    isActive: { type: Boolean, default: true },      // admin can disable an account
    failedLoginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date },
    passwordChangedAt: { type: Date },
    lastLoginAt: { type: Date },
    recentSearchedCities: { type: [String], default: [] },
    // unverified sign-ups are auto-deleted by MongoDB (TTL) 24h after registering; unset on verification
    expireAt: { type: Date, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
