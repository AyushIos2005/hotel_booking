// Central auth settings. Getters read process.env lazily so tests can override.
const bool = (v, d) => (v === undefined || v === "" ? d : String(v).toLowerCase() === "true");
const int = (v, d) => (Number.isFinite(parseInt(v, 10)) ? parseInt(v, 10) : d);
const isProd = () => process.env.NODE_ENV === "production";

export const authConfig = {
  get isProd() { return isProd(); },
  get accessSecret() { return process.env.JWT_ACCESS_SECRET; },
  get otpSecret() { return process.env.OTP_SECRET; },
  accessTtlSeconds: 15 * 60,            // access token + cookie: 15 min
  refreshTtlSeconds: 7 * 24 * 60 * 60,  // refresh token + cookie: 7 days
  maxSessionsPerUser: 5,
  otpTtlMinutes: 10,
  otpMaxAttempts: 5,
  otpResendCooldownSeconds: 60,
  otpMaxSendsPerHour: 5,
  maxFailedLogins: 5,
  lockMinutes: 15,
  bcryptRounds: 12,
  get loginOtpRequired() { return bool(process.env.LOGIN_OTP_REQUIRED, true); },
  // captcha can only be switched off outside production (handy for Postman)
  get captchaEnabled() { return isProd() ? true : bool(process.env.CAPTCHA_ENABLED, true); },
  get cookieSecure() { return bool(process.env.COOKIE_SECURE, isProd()); },
  get cookieSameSite() { return process.env.COOKIE_SAMESITE || "lax"; }, // use "none" (+secure) if API and site are on different domains
};

export const validateAuthEnv = () => {
  const problems = [];
  if (!process.env.JWT_ACCESS_SECRET || process.env.JWT_ACCESS_SECRET.length < 32) problems.push("JWT_ACCESS_SECRET (min 32 chars)");
  if (!process.env.OTP_SECRET || process.env.OTP_SECRET.length < 32) problems.push("OTP_SECRET (min 32 chars)");
  if (isProd() && !process.env.SMTP_HOST) problems.push("SMTP_HOST (required in production to send OTP emails)");
  if (problems.length) throw new Error(`Missing/weak env: ${problems.join(", ")}`);
};
export { int };
