import nodemailer from "nodemailer";
import { authConfig } from "../config/auth.js";
import { HttpError } from "../utils/helpers.js";

let transporter;
const getTransporter = () =>
  (transporter ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  }));

export const sendMail = async ({ to, subject, text, html }) => {
  if (!process.env.SMTP_HOST) {
    if (authConfig.isProd) throw new HttpError(503, "Email service is not configured");
    // Development fallback: print the email so you can test without SMTP
    console.log(`\n📧 [DEV MAIL → ${to}] ${subject}\n${text}\n`);
    return;
  }
  await getTransporter().sendMail({
    from: process.env.MAIL_FROM || `QuickStay <${process.env.SMTP_USER}>`,
    to, subject, text, html,
  });
};

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const wrap = (title, body) => `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;border:1px solid #eee;border-radius:12px">
<h2 style="margin:0 0 12px">QuickStay</h2><h3 style="margin:0 0 16px">${esc(title)}</h3>${body}
<p style="color:#888;font-size:12px;margin-top:24px">If this wasn't you, please secure your account.</p></div>`;

const PURPOSE_TEXT = {
  register: "verify your email address",
  login: "complete your sign-in",
  reset: "reset your password",
  "change-password": "confirm your password change",
};

export const otpMail = ({ name, code, purpose }) => ({
  subject: `${code} is your QuickStay verification code`,
  text: `Hi ${name || "there"}, use this code to ${PURPOSE_TEXT[purpose]}: ${code}\nIt expires in ${authConfig.otpTtlMinutes} minutes. Never share it with anyone.`,
  html: wrap("Your verification code", `<p>Use this code to ${esc(PURPOSE_TEXT[purpose])}:</p>
<p style="font-size:32px;letter-spacing:8px;font-weight:bold;margin:16px 0">${esc(code)}</p>
<p>It expires in ${authConfig.otpTtlMinutes} minutes. Never share it with anyone.</p>`),
});

const when = (d = new Date()) => new Date(d).toUTCString();

export const loginAlertMail = ({ name, ip, userAgent, time }) => ({
  subject: "New sign-in to your QuickStay account",
  text: `Hi ${name}, we noticed a sign-in.\nTime: ${when(time)}\nIP: ${ip}\nDevice: ${userAgent}\nIf this wasn't you, reset your password immediately.`,
  html: wrap("New sign-in detected", `<p>Hi ${esc(name)}, we noticed a sign-in to your account.</p>
<p><b>Time:</b> ${esc(when(time))}<br><b>IP:</b> ${esc(ip)}<br><b>Device:</b> ${esc(userAgent)}</p>
<p>If this wasn't you, reset your password immediately.</p>`),
});

export const passwordChangedMail = ({ name, ip, time }) => ({
  subject: "Your QuickStay password was changed",
  text: `Hi ${name}, your password was changed at ${when(time)} from IP ${ip}. If this wasn't you, reset your password immediately.`,
  html: wrap("Password changed", `<p>Hi ${esc(name)}, your password was changed on ${esc(when(time))} (IP ${esc(ip)}).</p>
<p>All other devices were signed out. If this wasn't you, reset your password immediately.</p>`),
});

export const welcomeMail = ({ name }) => ({
  subject: "Welcome to QuickStay 🎉",
  text: `Hi ${name}, your email is verified and your account is ready. Happy travels!`,
  html: wrap("Welcome aboard!", `<p>Hi ${esc(name)}, your email is verified and your account is ready. Happy travels!</p>`),
});

// Fire-and-forget notifications (must never break the main request)
export const notify = (to, mail) =>
  sendMail({ to, ...mail }).catch((e) => console.error("Notification mail failed:", e.message));
