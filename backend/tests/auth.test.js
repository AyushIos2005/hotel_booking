// Real app, routes, CAPTCHA, OTP and controllers. Database calls are stubbed in memory.
import test, { mock, after } from "node:test";
import assert from "node:assert/strict";
Object.assign(process.env, { NODE_ENV: "test", JWT_ACCESS_SECRET: "a".repeat(48), OTP_SECRET: "b".repeat(48), AUTH_RATE_LIMIT: "1000", CAPTCHA_ENABLED: "true", SMTP_HOST: "" });
const { default: app } = await import("../app.js");
const load = async (n) => (await import(`../models/${n}.js`)).default;
const [Captcha, User, Otp, Newsletter] = await Promise.all(["Captcha", "User", "Otp", "Newsletter"].map(load));
const { requireCaptcha } = await import("../services/captcha.service.js");
const { verifyOtp, hashCode } = await import("../services/otp.service.js");
const { unsubscribeToken } = await import("../controllers/newsletter.controller.js");

const store = new Map();
mock.method(Captcha, "create", async (d) => store.set(d._id, d));
mock.method(Captcha, "findOneAndDelete", async (q) => {
  const d = store.get(q._id);
  if (!d || d.expiresAt <= q.expiresAt.$gt) return null;
  store.delete(q._id); return d;
});
const server = app.listen(0);
after(() => server.close());
const call = async (method, path, body) => {
  const r = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};
// plant a captcha with a known answer
const { createHmac } = await import("node:crypto");
const plant = (id, ms = 60000) => { store.set(id, { textHash: createHmac("sha256", "b".repeat(48)).update("abcde").digest("hex"), expiresAt: new Date(Date.now() + ms) }); return { captchaId: id, captchaText: "ABCde" }; };

test("captcha: generate, refresh, correct, wrong, expired, missing, reused", async () => {
  const a = await call("GET", "/auth/captcha"), b = await call("GET", "/auth/captcha");
  assert.equal(a.status, 200); assert.match(a.body.svg, /^<svg/); assert.notEqual(a.body.captchaId, b.body.captchaId);
  assert.deepEqual(Object.keys(a.body).sort(), ["captchaId", "enabled", "success", "svg"]);
  const ok = plant("1"); await requireCaptcha(ok);
  await assert.rejects(requireCaptcha(ok), /incorrect or expired/);
  await assert.rejects(requireCaptcha({ ...plant("2"), captchaText: "zzzzz" }), /incorrect/);
  await assert.rejects(requireCaptcha(plant("3", -1)), /expired/);
  await assert.rejects(requireCaptcha({}), /required/);
});

test("login, signup and forgot password enforce captcha", async () => {
  const find = mock.method(User, "findOne", () => ({ select: async () => null }));
  const body = { email: "a@b.co", password: "Passw0rd!x", username: "Ann" };
  for (const p of ["/auth/login", "/auth/register", "/auth/forgot-password"]) assert.equal((await call("POST", p, body)).status, 400, p);
  assert.equal((await call("POST", "/auth/login", { ...body, ...plant("4") })).status, 401); // captcha ok, bad credentials
  find.mock.mockImplementation(async () => null);
  assert.equal((await call("POST", "/auth/forgot-password", { ...body, ...plant("5") })).status, 200);
  find.mock.mockImplementation(async () => ({ isVerified: true }));
  assert.equal((await call("POST", "/auth/register", { ...body, ...plant("6") })).status, 409);
  find.mock.restore();
});

test("database failure returns a generic 500; bodyless POST is not a crash", async () => {
  const log = mock.method(console, "error", () => {});
  Captcha.create.mock.mockImplementationOnce(async () => { throw new Error("secret detail"); });
  const r = await call("GET", "/auth/captcha");
  assert.equal(r.status, 500); assert.equal(r.body.message, "Server error");
  assert.equal((await call("POST", "/auth/login")).status, 400);
  log.mock.restore();
});

test("otp: wrong code fails, a code works only once even in parallel", async () => {
  const doc = { _id: 1, codeHash: hashCode("123456", "a@b.co", "reset") };
  mock.method(Otp, "findOneAndUpdate", async () => doc);
  let live = 1;
  mock.method(Otp, "deleteOne", async () => ({ deletedCount: live-- > 0 ? 1 : 0 }));
  const v = (code) => verifyOtp({ email: "a@b.co", purpose: "reset", code });
  await assert.rejects(v("000000"));
  const results = await Promise.allSettled([v("123456"), v("123456")]);
  assert.deepEqual(results.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
});

test("unsubscribe needs the emailed token and keeps the record", async () => {
  const upd = mock.method(Newsletter, "updateOne", async () => ({}));
  assert.equal((await call("POST", "/newsletter/unsubscribe", { email: "a@b.co", token: "x" })).status, 403);
  assert.equal((await call("POST", "/newsletter/unsubscribe", { email: "bad" })).status, 400);
  assert.equal(upd.mock.callCount(), 0);
  assert.equal((await call("POST", "/newsletter/unsubscribe", { email: "a@b.co", token: unsubscribeToken("a@b.co") })).status, 200);
  assert.equal(upd.mock.calls[0].arguments[1].$set.status, "unsubscribed");
});
