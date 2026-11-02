// Boots the app WITHOUT a database: checks routing, auth guards and input validation.
process.env.NODE_ENV = "test";
process.env.JWT_ACCESS_SECRET = "a".repeat(48);
process.env.OTP_SECRET = "b".repeat(48);
const { default: app } = await import("../app.js");
const s = app.listen(0); const base = `http://127.0.0.1:${s.address().port}`;
const jar = jwt => ({ "Content-Type": "application/json", ...(jwt ? { Authorization: `Bearer ${jwt}` } : {}) });
const jwt = (await import("jsonwebtoken")).default;
const checks = [
  ["GET", "/api/health", null, 200],
  ["GET", "/api/auth/me", null, 401],
  ["GET", "/api/admin/stats", null, 401],
  ["GET", "/api/rooms/owner", null, 401],
  ["GET", "/api/nope", null, 404],
  ["POST", "/api/auth/login", { email: "bad", password: "x" }, 400],
  ["POST", "/api/auth/login", { email: { $gt: "" }, password: { $gt: "" } }, 400],
  ["POST", "/api/auth/register", { username: "A", email: "a@b.co", password: "weak" }, 400],
];
let fail = 0;
for (const [m, p, body, want] of checks) {
  const r = await fetch(base + p, { method: m, headers: jar(), body: body ? JSON.stringify(body) : undefined });
  const ok = r.status === want; if (!ok) fail++;
  console.log(ok ? "PASS" : "FAIL", m, p, r.status);
}
const forged = jwt.sign({ sub: "x" }, "wrong-secret-wrong-secret-wrong-secret!!");
const r = await fetch(base + "/api/auth/me", { headers: jar(forged) });
console.log(r.status === 401 ? "PASS" : "FAIL", "forged JWT rejected", r.status); if (r.status !== 401) fail++;
s.close(); process.exit(fail ? 1 : 0);
