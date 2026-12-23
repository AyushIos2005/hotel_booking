import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { authConfig as cfg } from "../config/auth.js";
import Partner from "../models/Partner.js";
import { PERMISSIONS, ROLES } from "../config/rbac.js";
import { HttpError, asStr, normEmail, isEmail, passwordError } from "../utils/helpers.js";
import { sendOtp, verifyOtp, hasPendingOtp } from "../services/otp.service.js";
import { createCaptcha, requireCaptcha } from "../services/captcha.service.js";
import {
  issueSession, rotateSession, revokeCurrentSession, revokeAllSessions, clearAuthCookies, clientMeta,
} from "../services/token.service.js";
import { notify, loginAlertMail, passwordChangedMail, welcomeMail } from "../services/mail.service.js";

const DUMMY_HASH = bcrypt.hashSync("timing-equaliser-password", cfg.bcryptRounds);

export const safeUser = (u) => ({
  _id: u._id, username: u.username, email: u.email, image: u.image, role: u.role,
  isVerified: u.isVerified, createdAt: u.createdAt,
});
// Effective permissions: a plain user only gets hotel:register once their partner application is approved
const sessionPayload = async (u) => {
  let permissions = PERMISSIONS[u.role] || [];
  if (u.role === ROLES.USER && !(await Partner.exists({ email: u.email, status: "approved" }).catch(() => null)))
    permissions = permissions.filter((p) => p !== "hotel:register");
  return { success: true, user: safeUser(u), permissions };
};
const hash = (pw) => bcrypt.hash(pw, cfg.bcryptRounds);
const generic = (message) => ({ success: true, message });

const readEmail = (body) => {
  const email = normEmail(body.email);
  if (!isEmail(email)) throw new HttpError(400, "Enter a valid email address");
  return email;
};
const readNewPassword = (v) => {
  const pw = asStr(v);
  const err = passwordError(pw);
  if (err) throw new HttpError(400, err);
  return pw;
};

// ---------------- captcha ----------------
export const getCaptcha = async (_req, res) => {
  if (!cfg.captchaEnabled) return res.json({ success: true, enabled: false });
  res.set("Cache-Control", "no-store");
  res.json({ success: true, enabled: true, ...(await createCaptcha()) });
};

// ---------------- register (step 1) ----------------
export const register = async (req, res) => {
  const username = asStr(req.body.username).trim();
  const email = readEmail(req.body);
  const password = readNewPassword(req.body.password);
  if (username.length < 2 || username.length > 50) throw new HttpError(400, "Name must be 2–50 characters");
  await requireCaptcha(req.body);

  let user = await User.findOne({ email });
  if (user?.isVerified) throw new HttpError(409, "An account with this email already exists");

  const passwordHash = await hash(password);
  // Send first: if the cooldown refuses, an unverified account's password must not be overwritten
  await sendOtp({ email, purpose: "register", name: username });
  if (user) { // earlier sign-up never verified: let them retry with new details
    user.username = username; user.passwordHash = passwordHash;
    await user.save();
  } else {
    await User.create({ username, email, passwordHash, expireAt: new Date(Date.now() + 24 * 3600_000) });
  }
  res.status(201).json({ success: true, message: "Verification code sent to your email", email });
};

// ---------------- register (step 2) ----------------
export const verifyEmail = async (req, res) => {
  const email = readEmail(req.body);
  await verifyOtp({ email, purpose: "register", code: asStr(req.body.otp).trim() });
  const upd = await User.updateOne(
    { email, isVerified: false },
    { isVerified: true, $unset: { expireAt: 1 }, lastLoginAt: new Date() }
  );
  const user = upd.modifiedCount ? await User.findOne({ email }) : null;
  if (!user) throw new HttpError(400, "Invalid or expired code. Request a new one if needed");
  await issueSession(req, res, user);
  notify(user.email, welcomeMail({ name: user.username }));
  res.json({ ...(await sessionPayload(user)), message: "Email verified" });
};

// ---------------- login (step 1: password) ----------------
export const login = async (req, res) => {
  const email = readEmail(req.body);
  const password = asStr(req.body.password);
  if (!password) throw new HttpError(400, "Password is required");
  await requireCaptcha(req.body);

  const user = await User.findOne({ email }).select("+passwordHash");
  if (user?.lockUntil && user.lockUntil > new Date()) {
    const mins = Math.ceil((user.lockUntil - Date.now()) / 60_000);
    throw new HttpError(423, `Account temporarily locked. Try again in ${mins} minute(s) or reset your password`);
  }

  const ok = await bcrypt.compare(password, user?.passwordHash || DUMMY_HASH); // same cost whether or not the user exists
  if (!user || !ok) {
    if (user) {
      // atomic increment so parallel guesses cannot slip past the lockout
      const upd = await User.findOneAndUpdate({ _id: user._id }, { $inc: { failedLoginAttempts: 1 } }, { returnDocument: "after" });
      if (upd?.failedLoginAttempts >= cfg.maxFailedLogins)
        await User.updateOne({ _id: user._id }, { failedLoginAttempts: 0, lockUntil: new Date(Date.now() + cfg.lockMinutes * 60_000) });
    }
    throw new HttpError(401, "Invalid email or password");
  }

  if (!user.isVerified) { // correct password but email never confirmed -> resend verification code
    await sendOtp({ email, purpose: "register", name: user.username }).catch((e) => { if (e.status !== 429) throw e; });
    return res.status(403).json({ success: false, code: "EMAIL_NOT_VERIFIED", message: "Verify your email to continue. We sent you a code", email });
  }
  if (!user.isActive) throw new HttpError(403, "This account has been disabled. Contact support");

  await User.updateOne({ _id: user._id }, { failedLoginAttempts: 0, $unset: { lockUntil: 1 } });

  if (cfg.loginOtpRequired) {
    await sendOtp({ email, purpose: "login", name: user.username });
    return res.json({ success: true, otpRequired: true, email, message: "Verification code sent to your email" });
  }
  await finishLogin(req, res, user);
};

// ---------------- login (step 2: OTP) ----------------
export const verifyLogin = async (req, res) => {
  const email = readEmail(req.body);
  await verifyOtp({ email, purpose: "login", code: asStr(req.body.otp).trim() });
  const user = await User.findOne({ email });
  if (!user || !user.isActive || !user.isVerified) throw new HttpError(401, "Invalid or expired code");
  await finishLogin(req, res, user);
};

const finishLogin = async (req, res, user) => {
  const now = new Date();
  await User.updateOne({ _id: user._id }, { lastLoginAt: now });
  await issueSession(req, res, user);
  const { ip, userAgent } = clientMeta(req);
  notify(user.email, loginAlertMail({ name: user.username, ip, userAgent, time: now })); // login notification email
  res.json({ ...(await sessionPayload(user)), message: "Logged in" });
};

// ---------------- resend OTP ----------------
export const resendOtp = async (req, res) => {
  const email = readEmail(req.body);
  const purpose = asStr(req.body.purpose);
  if (!["register", "login", "reset"].includes(purpose)) throw new HttpError(400, "Invalid purpose");

  const user = await User.findOne({ email });
  const eligible =
    user && (purpose === "register" ? !user.isVerified
      : purpose === "reset" ? user.isVerified && user.isActive
      : user.isVerified && user.isActive && (await hasPendingOtp(email, "login"))); // only after the password step
  if (eligible) await sendOtp({ email, purpose, name: user.username });
  res.json(generic("If the request is valid, a new code has been sent"));
};

// ---------------- forgot / reset password ----------------
export const forgotPassword = async (req, res) => {
  const email = readEmail(req.body);
  await requireCaptcha(req.body);
  const user = await User.findOne({ email });
  if (user?.isVerified && user.isActive) {
    await sendOtp({ email, purpose: "reset", name: user.username }).catch((e) => console.error("forgot:", e.message));
  }
  res.json(generic("If an account exists for this email, a reset code has been sent")); // same answer either way
};

export const resetPassword = async (req, res) => {
  const email = readEmail(req.body);
  const newPassword = readNewPassword(req.body.newPassword);
  await verifyOtp({ email, purpose: "reset", code: asStr(req.body.otp).trim() });

  const user = await User.findOne({ email });
  if (!user || !user.isVerified) throw new HttpError(400, "Invalid or expired code");
  user.passwordHash = await hash(newPassword);
  user.passwordChangedAt = new Date();
  user.failedLoginAttempts = 0; user.lockUntil = undefined;
  await user.save();
  await revokeAllSessions(user._id);

  const { ip } = clientMeta(req);
  notify(user.email, passwordChangedMail({ name: user.username, ip, time: new Date() }));
  res.json({ success: true, message: "Password reset. You can log in now" });
};

// ---------------- change password (logged in, 2 steps) ----------------
export const requestPasswordChange = async (req, res) => {
  const user = await User.findById(req.user._id).select("+passwordHash");
  if (!(await bcrypt.compare(asStr(req.body.currentPassword), user.passwordHash)))
    throw new HttpError(401, "Current password is incorrect");
  await sendOtp({ email: user.email, purpose: "change-password", name: user.username });
  res.json({ success: true, message: "Verification code sent to your email" });
};

export const confirmPasswordChange = async (req, res) => {
  const currentPassword = asStr(req.body.currentPassword);
  const newPassword = readNewPassword(req.body.newPassword);
  const user = await User.findById(req.user._id).select("+passwordHash");
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw new HttpError(401, "Current password is incorrect");
  if (currentPassword === newPassword) throw new HttpError(400, "New password must be different");
  await verifyOtp({ email: user.email, purpose: "change-password", code: asStr(req.body.otp).trim() });

  user.passwordHash = await hash(newPassword);
  user.passwordChangedAt = new Date();
  await user.save();
  await revokeAllSessions(user._id);   // sign out every device…
  await issueSession(req, res, user);  // …but keep this one logged in

  const { ip } = clientMeta(req);
  notify(user.email, passwordChangedMail({ name: user.username, ip, time: new Date() }));
  res.json({ success: true, message: "Password changed. Other devices were signed out" });
};

// ---------------- session ----------------
export const me = async (req, res) => res.json(await sessionPayload(req.user));

export const refresh = async (req, res) => {
  const user = await rotateSession(req, res);
  res.json(await sessionPayload(user));
};

export const logout = async (req, res) => {
  await revokeCurrentSession(req);
  clearAuthCookies(res);
  res.json({ success: true, message: "Logged out" });
};

export const logoutAll = async (req, res) => {
  await revokeAllSessions(req.user._id);
  clearAuthCookies(res);
  res.json({ success: true, message: "Logged out from all devices" });
};
