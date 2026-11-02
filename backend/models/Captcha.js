import mongoose from "mongoose";

const captchaSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  textHash: { type: String, required: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export default mongoose.model("Captcha", captchaSchema);
