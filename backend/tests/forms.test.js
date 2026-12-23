// Real app, routes, auth, RBAC and schema validation. Database calls are stubbed.
import test, { mock, after } from "node:test";
import assert from "node:assert/strict";
Object.assign(process.env, { NODE_ENV: "test", JWT_ACCESS_SECRET: "a".repeat(48), OTP_SECRET: "b".repeat(48), FORM_RATE_LIMIT: "1000" });
const { default: app } = await import("../app.js");
const { default: User } = await import("../models/User.js");
const { default: Partner } = await import("../models/Partner.js");
const { default: Newsletter } = await import("../models/Newsletter.js");
const { signAccessToken } = await import("../services/token.service.js");

const server = app.listen(0);
after(() => server.close());
const call = async (method, path, body, token) => {
  const r = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, { method,
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};
const dup = () => Object.assign(new Error("dup"), { code: 11000 });
const good = { name: "A Owner", email: " Own@Example.COM ", phone: "+91 98765 43210", companyName: "Sea View", address: "1 Road", city: "Puri", state: "Odisha", country: "India", zipCode: "752001", numberOfRooms: "12" };

test("newsletter: success, invalid, duplicate, database failure", async () => {
  mock.method(Newsletter, "findOneAndUpdate", async () => null);
  const create = mock.method(Newsletter, "create", async () => ({}));
  assert.equal((await call("POST", "/newsletter/subscribe", { email: "  A@B.CO " })).status, 201);
  assert.equal(create.mock.calls[0].arguments[0].email, "a@b.co");
  for (const email of ["bad", "", { $gt: "" }]) assert.equal((await call("POST", "/newsletter/subscribe", { email })).status, 400);
  create.mock.mockImplementation(async () => { throw dup(); });
  assert.equal((await call("POST", "/newsletter/subscribe", { email: "a@b.co" })).status, 409);
  const log = mock.method(console, "error", () => {});
  create.mock.mockImplementation(async () => { throw new Error("db down secret"); });
  const r = await call("POST", "/newsletter/subscribe", { email: "a@b.co" });
  assert.equal(r.status, 500); assert.equal(r.body.message, "Server error");
  log.mock.restore(); create.mock.restore();
});

test("partner: success forces pending, validation, duplicate", async () => {
  let saved;
  const save = mock.method(Partner.prototype, "save", async function () { saved = this; });
  assert.equal((await call("POST", "/partner/register", { ...good, status: "approved" })).status, 201);
  assert.equal(saved.status, "pending"); assert.equal(saved.email, "own@example.com"); assert.equal(saved.numberOfRooms, 12);
  for (const [k, v] of [["name", ""], ["email", "x"], ["phone", "abc"], ["numberOfRooms", "0"], ["numberOfRooms", "2.5"], ["numberOfRooms", "-1"], ["numberOfRooms", ""], ["website", "javascript:alert(1)"]]) {
    const r = await call("POST", "/partner/register", { ...good, [k]: v });
    assert.equal(r.status, 400, `${k}=${v}`); assert.ok(r.body.errors[k], `${k}=${v}`);
  }
  save.mock.mockImplementation(async () => { throw dup(); });
  assert.equal((await call("POST", "/partner/register", good)).status, 409);
  save.mock.restore();
});

test("admin APIs: 401 anonymous, 403 non-admin, admin can list/view/approve/reject", async () => {
  const users = { u: "user", o: "hotelOwner", a: "admin" };
  mock.method(User, "findById", async (id) => ({ _id: id, role: users[id], isActive: true, isVerified: true }));
  const tok = (id) => signAccessToken({ _id: id });
  const routes = [["GET", "/partner/admin"], ["GET", "/partner/admin/1"], ["PATCH", "/partner/admin/1/status", { status: "approved" }]];
  for (const [m, p, b] of routes) {
    assert.equal((await call(m, p, b)).status, 401);
    for (const id of ["u", "o"]) assert.equal((await call(m, p, b && { ...b, role: "admin" }, tok(id))).status, 403);
  }
  mock.method(Partner, "find", () => ({ sort: () => ({ skip: () => ({ limit: async () => [] }) }) }));
  mock.method(Partner, "countDocuments", async () => 0);
  mock.method(Partner, "findById", async () => ({ name: "x" }));
  const upd = mock.method(Partner, "findByIdAndUpdate", async (_id, u) => u.$set);
  assert.equal((await call("GET", "/partner/admin?status=pending", null, tok("a"))).status, 200);
  assert.equal((await call("GET", "/partner/admin?status=bogus", null, tok("a"))).status, 400);
  assert.equal((await call("GET", "/partner/admin/1", null, tok("a"))).status, 200);
  for (const status of ["approved", "rejected"]) assert.equal((await call("PATCH", "/partner/admin/1/status", { status }, tok("a"))).body.partner.status, status);
  assert.equal((await call("PATCH", "/partner/admin/1/status", { status: "pending" }, tok("a"))).status, 400);
  assert.equal(upd.mock.callCount(), 2);
});
