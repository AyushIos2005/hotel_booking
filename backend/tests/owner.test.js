import test, { mock } from "node:test";
import assert from "node:assert/strict";
const { registerHotel } = await import("../controllers/hotel.controller.js");
const { default: Hotel } = await import("../models/Hotel.js");
const { default: Partner } = await import("../models/Partner.js");

test("only an approved partner can become hotelOwner", async () => {
  mock.method(Hotel, "exists", async () => null);
  const create = mock.method(Hotel, "create", async (d) => d);
  const approved = mock.method(Partner, "exists", async () => null);
  const user = { _id: "1", email: "a@b.co", role: "user", save: async () => {} };
  const req = { user, body: { name: "H", address: "A", contact: "9999999999", city: "C" } };
  const res = { status(c) { this.code = c; return this; }, json() {} };
  await registerHotel(req, res);
  assert.equal(res.code, 403); assert.equal(user.role, "user"); assert.equal(create.mock.callCount(), 0);
  approved.mock.mockImplementation(async () => ({ _id: "p" }));
  await registerHotel(req, res);
  assert.equal(res.code, 201); assert.equal(user.role, "hotelOwner");
  assert.deepEqual(approved.mock.calls[1].arguments[0], { email: "a@b.co", status: "approved" });
});

test("admin can list their own hotel without approval and stays admin", async () => {
  mock.method(Hotel, "exists", async () => null);
  mock.method(Hotel, "create", async (d) => d);
  const user = { _id: "9", email: "admin@b.co", role: "admin", save: async () => {} };
  const res = { status(c) { this.code = c; return this; }, json() {} };
  await registerHotel({ user, body: { name: "H", address: "A", contact: "9999999999", city: "C" } }, res);
  assert.equal(res.code, 201); assert.equal(user.role, "admin");
  const { can } = await import("../config/rbac.js");
  for (const p of ["hotel:register", "room:create", "booking:read:hotel"]) assert.ok(can("admin", p), p);
});
