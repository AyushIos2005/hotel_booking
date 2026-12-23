import mongoose from "mongoose";
import { isEmail } from "../utils/helpers.js";

export const PARTNER_STATUSES = ["pending", "approved", "rejected"];
const text = (max, required = true) => ({ type: String, trim: true, maxlength: max, required });
export const isPhone = (v) => /^\+?[\d\s().-]+$/.test(v) && /^\d{7,15}$/.test(v.replace(/\D/g, ""));

const PartnerSchema = new mongoose.Schema(
  {
    name: text(100), // owner name
    email: { ...text(254), unique: true, lowercase: true, validate: [isEmail, "Enter a valid email address"] },
    phone: { ...text(25), validate: [isPhone, "Enter a valid phone number"] },
    companyName: text(150), // property name
    website: { ...text(200, false), validate: [(v) => !v || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(v), "Website must start with http:// or https://"] },
    address: text(300),
    city: text(100),
    state: text(100),
    country: text(100),
    zipCode: text(20),
    numberOfRooms: { type: Number, required: true, min: [1, "Number of rooms must be at least 1"], max: 10000, validate: [Number.isInteger, "Number of rooms must be a whole number"] },
    message: text(2000, false),
    status: { type: String, enum: PARTNER_STATUSES, default: "pending", index: true },
  },
  { timestamps: true }
);

export default mongoose.model("Partner", PartnerSchema);
