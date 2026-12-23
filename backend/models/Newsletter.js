import mongoose from "mongoose";
import { isEmail } from "../utils/helpers.js";

const schema = new mongoose.Schema(
  { email: { type: String, required: true, unique: true, trim: true, lowercase: true, maxlength: 254, validate: [isEmail, "Enter a valid email address"] },
    status: { type: String, enum: ["subscribed", "unsubscribed"], default: "subscribed" },
    unsubscribedAt: Date },
  { timestamps: true }
);
export default mongoose.model("Newsletter", schema);
