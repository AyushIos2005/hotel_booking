import crypto from "crypto";
import Newsletter from "../models/Newsletter.js";
import { notify } from "../services/mail.service.js";
import { authConfig } from "../config/auth.js";
import { HttpError, asStr, normEmail, isEmail } from "../utils/helpers.js";

// Only someone who received the email holds this, so nobody can unsubscribe other people
export const unsubscribeToken = (email) =>
  crypto.createHmac("sha256", authConfig.otpSecret).update(`unsubscribe|${email}`).digest("hex");

const readEmail = (body) => {
  const email = normEmail(body?.email);
  if (!isEmail(email)) throw new HttpError(400, "Enter a valid email address");
  return email;
};

// POST /api/newsletter/subscribe
export const subscribeNewsletter = async (req, res) => {
  const email = readEmail(req.body);
  try {
    const revived = await Newsletter.findOneAndUpdate(
      { email, status: "unsubscribed" }, { $set: { status: "subscribed" }, $unset: { unsubscribedAt: 1 } });
    if (!revived) await Newsletter.create({ email });
  } catch (e) {
    if (e.code === 11000) throw new HttpError(409, "This email is already subscribed");
    throw e;
  }
  const site = (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim();
  const url = `${site}/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubscribeToken(email)}`;
  notify(email, { subject: "You're subscribed to QuickStay", text: `Unsubscribe: ${url}`, html: `<p><a href="${url}">Unsubscribe</a></p>` });
  res.status(201).json({ success: true, message: "You're subscribed" });
};

// POST /api/newsletter/unsubscribe { email, token }
export const unsubscribeNewsletter = async (req, res) => {
  const email = readEmail(req.body);
  const given = Buffer.from(asStr(req.body.token));
  const want = Buffer.from(unsubscribeToken(email));
  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) throw new HttpError(403, "This unsubscribe link is not valid");
  await Newsletter.updateOne({ email, status: { $ne: "unsubscribed" } }, { $set: { status: "unsubscribed", unsubscribedAt: new Date() } });
  res.json({ success: true, message: "You have been unsubscribed" });
};
