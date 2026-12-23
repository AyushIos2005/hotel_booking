// End-to-end test of auth (OTP, captcha, lockout, refresh rotation), RBAC and bookings against a REAL MongoDB.
// SAFE: refuses to run unless the DB name ends with "-test" (it drops the database first).
//   MONGODB_URI=mongodb://127.0.0.1:27017/hotel-booking-test npm run test:integration
import crypto from "crypto";
process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = "a".repeat(48);
process.env.OTP_SECRET = "b".repeat(48);
process.env.AUTH_RATE_LIMIT = "10000";
process.env.CAPTCHA_ENABLED = "false";
process.env.SMTP_HOST = "";
const URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/hotel-booking-test";
if (!/-test(\?|$)/.test(URI)) { console.error("Refusing to run: MONGODB_URI database name must end with -test"); process.exit(1); }

const { default: mongoose } = await import("mongoose");
// Some Mongo-compatible servers (e.g. FerretDB) lack TTL indexes. Set NO_TTL_INDEXES=1 to skip them in this test only.
if (process.env.NO_TTL_INDEXES === "1") {
  const orig = mongoose.mongo.Collection.prototype.createIndex;
  mongoose.mongo.Collection.prototype.createIndex = function (spec, opts, ...rest) {
    if (opts && typeof opts === "object") { opts = { ...opts }; delete opts.expireAfterSeconds; }
    return orig.call(this, spec, opts, ...rest);
  };
}
const { default: app } = await import("../app.js");
const { default: User } = await import("../models/User.js");
const { default: Otp } = await import("../models/Otp.js");
const { default: Captcha } = await import("../models/Captcha.js");
const { default: Hotel } = await import("../models/Hotel.js");
const { default: Room } = await import("../models/Room.js");
const bcrypt = (await import("bcryptjs")).default;

await mongoose.connect(URI);
await mongoose.connection.dropDatabase();
await Promise.all([User, Otp, Captcha, Hotel, Room].map((m) => m.syncIndexes()));

// capture "emails" printed by the dev mail fallback
const mails = [];
const realLog = console.log;
console.log = (...a) => { const t = a.join(" "); if (t.includes("[DEV MAIL")) mails.push(t); else realLog(...a); };
const lastCode = (to) => { const m = [...mails].reverse().find((x) => x.includes(`→ ${to}]`) && /\b\d{6}\b/.test(x)); return m?.match(/\b(\d{6})\b/)?.[1]; };
const mailCount = (to, subj) => mails.filter((x) => x.includes(`→ ${to}]`) && x.includes(subj)).length;

const server = app.listen(0); const base = `http://127.0.0.1:${server.address().port}/api`;
class Client {
  jar = {};
  async req(method, path, body) {
    const res = await fetch(base + path, {
      method, headers: { "Content-Type": "application/json", cookie: Object.entries(this.jar).map(([k, v]) => `${k}=${v}`).join("; ") },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(";"); const i = kv.indexOf("="); const k = kv.slice(0, i), v = kv.slice(i + 1); v ? (this.jar[k] = v) : delete this.jar[k]; }
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }
  get = (p) => this.req("GET", p); post = (p, b) => this.req("POST", p, b); patch = (p, b) => this.req("PATCH", p, b);
}

let pass = 0, fail = 0;
const t = (name, cond, extra = "") => { cond ? pass++ : fail++; realLog(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : "  → " + extra}`); };
const freshOtp = () => Otp.deleteMany({});

const EMAIL = "vikash@example.com", PW = "Secret123", NEWPW = "Better456";
const u = new Client();

// ---------- register ----------
t("register: weak password rejected", (await u.post("/auth/register", { username: "Vikash", email: EMAIL, password: "short" })).status === 400);
t("register: bad email rejected", (await u.post("/auth/register", { username: "Vikash", email: "nope", password: PW })).status === 400);
t("register: NoSQL-injection object rejected", (await u.post("/auth/login", { email: { $gt: "" }, password: { $gt: "" } })).status === 400);
let r = await u.post("/auth/register", { username: "Vikash", email: EMAIL, password: PW });
t("register: 201 + OTP mailed", r.status === 201 && !!lastCode(EMAIL), JSON.stringify(r.body));
r = await u.post("/auth/login", { email: EMAIL, password: PW });
t("login before verifying -> 403 EMAIL_NOT_VERIFIED", r.status === 403 && r.body.code === "EMAIL_NOT_VERIFIED", JSON.stringify(r.body));
t("verify-email: wrong code rejected", (await u.post("/auth/verify-email", { email: EMAIL, otp: "000000" })).status === 400);
r = await u.post("/auth/verify-email", { email: EMAIL, otp: lastCode(EMAIL) });
t("verify-email: ok, session cookies set", r.status === 200 && u.jar.at && u.jar.rt, JSON.stringify(r.body));
t("welcome mail sent", mailCount(EMAIL, "Welcome") === 1);
r = await u.get("/auth/me");
t("me: role=user with permissions", r.body.user?.role === "user" && r.body.permissions.includes("booking:create"), JSON.stringify(r.body));

// ---------- login with OTP + notification ----------
await u.post("/auth/logout"); t("logout clears cookies", !u.jar.at && (await u.get("/auth/me")).status === 401);
await freshOtp();
r = await u.post("/auth/login", { email: EMAIL, password: "Wrong123x" });
t("login: wrong password -> 401 generic", r.status === 401 && r.body.message === "Invalid email or password");
r = await u.post("/auth/login", { email: "ghost@example.com", password: PW });
t("login: unknown user -> same 401", r.status === 401 && r.body.message === "Invalid email or password");
r = await u.post("/auth/login", { email: EMAIL, password: PW });
t("login step1: otpRequired, no session yet", r.status === 200 && r.body.otpRequired && !u.jar.at, JSON.stringify(r.body));
const wrongLoginOtp = lastCode(EMAIL) === "123456" ? "123457" : "123456";
t("login step2: wrong OTP rejected", (await u.post("/auth/login/verify", { email: EMAIL, otp: wrongLoginOtp })).status === 400);
const loginCode = lastCode(EMAIL);
r = await u.post("/auth/login/verify", { email: EMAIL, otp: loginCode });
t("login step2: correct OTP -> session", r.status === 200 && !!u.jar.at, JSON.stringify(r.body));
t("login notification email sent", mailCount(EMAIL, "New sign-in") === 1);
t("OTP is single-use", (await new Client().post("/auth/login/verify", { email: EMAIL, otp: loginCode })).status === 400);

// ---------- OTP brute-force protection ----------
await freshOtp();
const bf = new Client(); await bf.post("/auth/login", { email: EMAIL, password: PW });
const real = lastCode(EMAIL);
const wrong = real === "999999" ? "999998" : "999999";
for (let i = 0; i < 5; i++) await bf.post("/auth/login/verify", { email: EMAIL, otp: wrong });
t("5 wrong guesses burn the OTP (even the right code fails)", (await bf.post("/auth/login/verify", { email: EMAIL, otp: real })).status === 400);
r = await new Client().post("/auth/resend-otp", { email: EMAIL, purpose: "register" });
t("resend for verified account is generic (no leak)", r.status === 200 && /If the request is valid/.test(r.body.message));
await freshOtp(); const cd = new Client(); await cd.post("/auth/login", { email: EMAIL, password: PW });
r = await cd.post("/auth/resend-otp", { email: EMAIL, purpose: "login" });
t("resend within cooldown -> 429 with wait message", r.status === 429 && /wait/.test(r.body.message), JSON.stringify(r.body));
await freshOtp(); const cd2 = new Client(); await cd2.post("/auth/login", { email: EMAIL, password: PW });
let blocked = false; try { await (await import("../services/otp.service.js")).sendOtp({ email: EMAIL, purpose: "login", name: "x" }); } catch (e) { blocked = e.status === 429; }
t("OTP resend cooldown enforced (429)", blocked);

// ---------- RBAC ----------
const login = async (c, email, pw) => { await freshOtp(); const a = await c.post("/auth/login", { email, password: pw }); if (!a.body.otpRequired) return a; return c.post("/auth/login/verify", { email, otp: lastCode(email) }); };
t("RBAC: user blocked from admin API (403)", (await u.get("/admin/users")).status === 403);
t("RBAC: user blocked from owner rooms (403)", (await u.get("/rooms/owner")).status === 403);
t("RBAC: anonymous blocked (401)", (await new Client().get("/bookings/user")).status === 401);
t("RBAC: unapproved user cannot become owner (403)", (await u.post("/hotels", { name: "X", address: "1 Road", contact: "9999999999", city: "Kolkata" })).status === 403);
const { default: Partner } = await import("../models/Partner.js");
await Partner.create({ name: "O", email: (await u.get("/auth/me")).body.user.email, phone: "9999999999", companyName: "Taj Test", address: "1 Road", city: "Kolkata", state: "WB", country: "India", zipCode: "700001", numberOfRooms: 1, status: "approved" });
r = await u.post("/hotels", { name: "Taj Test", address: "1 Road", contact: "9999999999", city: "Kolkata" });
t("hotel register -> role becomes hotelOwner", r.status === 201 && (await u.get("/auth/me")).body.user.role === "hotelOwner", JSON.stringify(r.body));
t("RBAC: owner can now list own rooms", (await u.get("/rooms/owner")).status === 200);
t("RBAC: owner still blocked from admin API", (await u.get("/admin/stats")).status === 403);

// ---------- admin ----------
await User.create({ username: "Root", email: "admin@example.com", passwordHash: await bcrypt.hash("Admin12345", 12), role: "admin", isVerified: true });
const a = new Client(); r = await login(a, "admin@example.com", "Admin12345");
t("admin login (OTP)", r.status === 200 && r.body.user.role === "admin", JSON.stringify(r.body));
r = await a.get("/admin/stats"); t("admin stats ok", r.status === 200 && r.body.stats.hotels === 1, JSON.stringify(r.body));
r = await a.get("/admin/users?search=vikash"); t("admin user search", r.status === 200 && r.body.users.length === 1 && !r.body.users[0].passwordHash, JSON.stringify(r.body).slice(0, 200));
const vid = r.body.users[0]._id;
t("admin cannot demote self", (await a.patch(`/admin/users/${(await User.findOne({ role: "admin" }))._id}/role`, { role: "user" })).status === 400);
t("admin: invalid role rejected", (await a.patch(`/admin/users/${vid}/role`, { role: "superuser" })).status === 400);
t("admin can't be booked as owner perms (admin hitting owner route 403)", (await a.get("/rooms/owner")).status === 403);

// ---------- bookings (+ overlap) ----------
const hotel = await Hotel.findOne(); const room = await Room.create({ hotel: hotel._id, roomType: "Double Bed", pricePerNight: 100, amenities: ["Free WiFi"], images: ["x"] });
const guest = new Client(); await guest.post("/auth/register", { username: "Guest", email: "guest@example.com", password: PW });
await guest.post("/auth/verify-email", { email: "guest@example.com", otp: lastCode("guest@example.com") });
const d = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
r = await guest.post("/bookings/book", { room: room._id, checkInDate: d(5), checkOutDate: d(8), guests: 2 });
t("booking created, price = 3 nights", r.status === 201 && r.body.booking.totalPrice === 300, JSON.stringify(r.body));
t("overlapping booking -> 409", (await u.post("/bookings/book", { room: room._id, checkInDate: d(6), checkOutDate: d(9), guests: 1 })).status === 409);
r = await u.get("/bookings/hotel"); t("owner dashboard sees booking + guest name", r.status === 200 && r.body.dashboardData.totalBookings === 1 && r.body.dashboardData.bookings[0].user.username === "Guest" && !r.body.dashboardData.bookings[0].user.passwordHash, JSON.stringify(r.body).slice(0, 300));
t("guest can't view owner dashboard", (await guest.get("/bookings/hotel")).status === 403);
r = await guest.patch(`/bookings/${(await guest.get("/bookings/user")).body.bookings[0]._id}/cancel`);
t("cancel frees the dates", r.status === 200 && (await u.post("/bookings/check-availability", { room: room._id, checkInDate: d(5), checkOutDate: d(8) })).body.isAvailable === true);

// ---------- disable user kicks sessions ----------
r = await a.patch(`/admin/users/${(await User.findOne({ email: "guest@example.com" }))._id}/status`, { isActive: false });
t("admin disables user", r.status === 200 && r.body.user.isActive === false);
t("disabled user's session dies immediately", (await guest.get("/auth/me")).status === 401);
t("disabled user cannot log in", (await login(new Client(), "guest@example.com", PW)).status === 403);

// ---------- refresh rotation ----------
const rc = new Client(); await login(rc, EMAIL, PW);
const oldRt = rc.jar.rt;
r = await rc.post("/auth/refresh"); t("refresh issues new tokens", r.status === 200 && rc.jar.rt && rc.jar.rt !== oldRt);
const stolen = new Client(); stolen.jar.rt = oldRt;
t("old refresh token can't be reused", (await stolen.post("/auth/refresh")).status === 401);

// ---------- forgot / reset password ----------
const f = new Client();
r = await f.post("/auth/forgot-password", { email: "nobody@example.com" });
const generic1 = r.body.message; t("forgot: unknown email -> generic ok", r.status === 200);
await freshOtp(); r = await f.post("/auth/forgot-password", { email: EMAIL });
t("forgot: known email -> identical response", r.status === 200 && r.body.message === generic1);
const oldAccess = rc.jar.at; const resetCode = lastCode(EMAIL);
t("reset: weak new password rejected", (await f.post("/auth/reset-password", { email: EMAIL, otp: resetCode, newPassword: "abc" })).status === 400);
r = await f.post("/auth/reset-password", { email: EMAIL, otp: resetCode, newPassword: NEWPW });
t("reset: ok + 'password changed' mail", r.status === 200 && mailCount(EMAIL, "password was changed") >= 1, JSON.stringify(r.body));
await new Promise((x) => setTimeout(x, 1100));
const stale = new Client(); stale.jar.at = oldAccess;
t("reset revokes old sessions & access tokens", (await stale.get("/auth/me")).status === 401 && (await rc.post("/auth/refresh")).status === 401);
t("old password no longer works", (await login(new Client(), EMAIL, PW)).status === 401);
const n = new Client(); t("new password works", (await login(n, EMAIL, NEWPW)).status === 200);

// ---------- change password ----------
t("change-pw: wrong current password", (await n.post("/auth/change-password/request", { currentPassword: "Nope12345" })).status === 401);
await freshOtp(); t("change-pw: request sends OTP", (await n.post("/auth/change-password/request", { currentPassword: NEWPW })).status === 200);
t("change-pw: wrong OTP", (await n.post("/auth/change-password/confirm", { currentPassword: NEWPW, newPassword: "Third789x", otp: "000000" })).status === 400);
r = await n.post("/auth/change-password/confirm", { currentPassword: NEWPW, newPassword: "Third789x", otp: lastCode(EMAIL) });
t("change-pw: ok and this device stays logged in", r.status === 200 && (await n.get("/auth/me")).status === 200, JSON.stringify(r.body));
t("change-pw: new password works", (await login(new Client(), EMAIL, "Third789x")).status === 200);

// ---------- lockout ----------
const lk = new Client();
for (let i = 0; i < 5; i++) await lk.post("/auth/login", { email: "admin@example.com", password: "Bad123456" });
r = await lk.post("/auth/login", { email: "admin@example.com", password: "Admin12345" });
t("5 bad passwords -> account locked (423) even with right password", r.status === 423, JSON.stringify(r.body));

// ---------- captcha ----------
process.env.CAPTCHA_ENABLED = "true";
const cc = new Client();
r = await cc.get("/auth/captcha"); t("captcha: svg + id returned", r.status === 200 && r.body.enabled && r.body.svg?.includes("<svg") && r.body.captchaId, JSON.stringify(r.body).slice(0, 120));
t("captcha: login without captcha -> 400", (await cc.post("/auth/login", { email: EMAIL, password: "Third789x" })).status === 400);
t("captcha: wrong answer -> 400", (await cc.post("/auth/login", { email: EMAIL, password: "Third789x", captchaId: r.body.captchaId, captchaText: "zzzzz" })).status === 400);
t("captcha: consumed after one try", (await Captcha.countDocuments({ _id: r.body.captchaId })) === 0);
const known = async (text) => { const id = crypto.randomBytes(8).toString("hex"); await Captcha.create({ _id: id, textHash: crypto.createHmac("sha256", process.env.OTP_SECRET).update(text.toLowerCase()).digest("hex"), expiresAt: new Date(Date.now() + 60000) }); return id; };
await freshOtp(); const id1 = await known("AbC12");
r = await cc.post("/auth/login", { email: EMAIL, password: "Third789x", captchaId: id1, captchaText: "abc12" });
t("captcha: right answer (case-insensitive) passes", r.status === 200 && r.body.otpRequired, JSON.stringify(r.body));
t("captcha: can't be replayed", (await cc.post("/auth/login", { email: EMAIL, password: "Third789x", captchaId: id1, captchaText: "abc12" })).status === 400);
t("captcha: forgot-password also protected", (await cc.post("/auth/forgot-password", { email: EMAIL })).status === 400);
process.env.CAPTCHA_ENABLED = "false";

realLog(`\n${pass} passed, ${fail} failed`);
server.close(); await mongoose.connection.dropDatabase(); await mongoose.disconnect();
process.exit(fail ? 1 : 0);
