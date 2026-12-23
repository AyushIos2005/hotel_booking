// Role-Based Access Control: roles -> permissions.
// Routes ask for a PERMISSION (not a role), so adding a new role later = editing this one file.
export const ROLES = { USER: "user", OWNER: "hotelOwner", ADMIN: "admin" };

const user = [
  "profile:read", "profile:update",
  "hotel:register",
  "booking:create", "booking:read:own", "booking:cancel:own",
  "ai:use",
];
const owner = [
  ...user,
  "room:create", "room:update", "room:delete", "room:read:own",
  "booking:read:hotel",
  "ai:owner",
];
const admin = [
  "profile:read", "profile:update", "ai:use",
  "admin:stats:read", "admin:users:read", "admin:users:role", "admin:users:status",
  "admin:hotels:read",
  // an admin may also run their own hotel (role stays admin)
  "hotel:register", "room:create", "room:update", "room:delete", "room:read:own", "booking:read:hotel", "ai:owner",
  "admin:partners:read", "admin:partners:update", "admin:bookings:read",
];

export const PERMISSIONS = { [ROLES.USER]: user, [ROLES.OWNER]: owner, [ROLES.ADMIN]: admin };
export const can = (role, permission) => PERMISSIONS[role]?.includes(permission) ?? false;
export const isRole = (r) => Object.values(ROLES).includes(r);
