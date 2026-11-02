import crypto from "crypto";
import svgCaptcha from "svg-captcha";
import Captcha from "../models/Captcha.js";
import { authConfig as cfg } from "../config/auth.js";
import { HttpError, asStr } from "../utils/helpers.js";

const hash = (t) => crypto.createHmac("sha256", cfg.otpSecret).update(t.toLowerCase()).digest("hex");

export const createCaptcha = async () => {
  const { text, data } = svgCaptcha.create({
    size: 5, noise: 3, color: true, background: "#f4f4f5", width: 150, height: 50,
    ignoreChars: "0oO1iIlL", // avoid look-alike characters
  });
  const id = crypto.randomBytes(16).toString("hex");
  await Captcha.create({ _id: id, textHash: hash(text), expiresAt: new Date(Date.now() + 5 * 60_000) });
  return { captchaId: id, svg: data };
};

/** Single-use: the captcha is consumed whether the answer is right or wrong. */
export const requireCaptcha = async (body) => {
  if (!cfg.captchaEnabled) return;
  const id = asStr(body.captchaId);
  const text = asStr(body.captchaText).trim();
  if (!id || !text) throw new HttpError(400, "Captcha is required");
  const doc = await Captcha.findOneAndDelete({ _id: id, expiresAt: { $gt: new Date() } });
  const ok = doc && doc.textHash.length === hash(text).length &&
    crypto.timingSafeEqual(Buffer.from(doc.textHash), Buffer.from(hash(text)));
  if (!ok) throw new HttpError(400, "Captcha is incorrect or expired");
};
