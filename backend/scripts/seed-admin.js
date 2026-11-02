// Usage: ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='StrongPass123' node scripts/seed-admin.js
// (or put them in .env). Creates a verified admin, or promotes the existing account with that email.
import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../models/User.js";
import { passwordError, normEmail, isEmail } from "../utils/helpers.js";

const email = normEmail(process.env.ADMIN_EMAIL);
const password = process.env.ADMIN_PASSWORD || "";
if (!isEmail(email) || passwordError(password)) {
  console.error("Set a valid ADMIN_EMAIL and a strong ADMIN_PASSWORD (8+ chars, letters + numbers)");
  process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI);
const existing = await User.findOne({ email });
if (existing) {
  existing.role = "admin"; existing.isVerified = true; existing.isActive = true; existing.expireAt = undefined;
  await existing.save();
  console.log(`✅ ${email} promoted to admin (password unchanged)`);
} else {
  await User.create({ username: "Admin", email, passwordHash: await bcrypt.hash(password, 12), role: "admin", isVerified: true });
  console.log(`✅ Admin created: ${email}`);
}
await mongoose.disconnect();
