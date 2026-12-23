import Partner, { PARTNER_STATUSES } from "../models/Partner.js";
import { HttpError, asStr, normEmail } from "../utils/helpers.js";

// Whitelist: status and any other client-supplied keys are ignored
const FIELDS = ["name", "email", "phone", "companyName", "website", "address", "city", "state", "country", "zipCode", "message"];

// POST /api/partner/register
export const registerPartner = async (req, res) => {
  const body = req.body || {};
  const data = Object.fromEntries(FIELDS.map((f) => [f, asStr(body[f]).trim()]));
  data.email = normEmail(data.email);
  data.numberOfRooms = /^\d+$/.test(String(body.numberOfRooms ?? "").trim()) ? Number(body.numberOfRooms) : body.numberOfRooms === undefined || body.numberOfRooms === "" ? undefined : NaN;

  const doc = new Partner(data);
  const invalid = await doc.validate().then(() => null, (e) => e);
  if (invalid) {
    const errors = Object.fromEntries(Object.entries(invalid.errors).map(([k, e]) => [k,
      e.kind === "required" ? "This field is required" : e.name === "CastError" ? "Enter a whole number of 1 or more" : e.message]));
    return res.status(400).json({ success: false, message: "Please correct the highlighted fields", errors });
  }
  try {
    await doc.save(); // unique index on email also covers concurrent submits
  } catch (e) {
    if (e.code === 11000) throw new HttpError(409, "An application with this email already exists");
    throw e;
  }
  res.status(201).json({ success: true, message: "Application received. Its status is pending." });
};

// GET /api/partner/admin?status=&page=
export const listPartners = async (req, res) => {
  const status = asStr(req.query.status);
  if (status && !PARTNER_STATUSES.includes(status)) throw new HttpError(400, "Invalid status filter");
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const filter = status ? { status } : {};
  const [partners, total] = await Promise.all([
    Partner.find(filter).sort({ createdAt: -1 }).skip((page - 1) * 20).limit(20),
    Partner.countDocuments(filter),
  ]);
  res.json({ success: true, partners, total, page, pages: Math.ceil(total / 20) });
};

// GET /api/partner/admin/:id
export const getPartner = async (req, res) => {
  const partner = await Partner.findById(req.params.id);
  if (!partner) throw new HttpError(404, "Application not found");
  res.json({ success: true, partner });
};

// PATCH /api/partner/admin/:id/status  (changes status only; never creates a hotel)
export const updatePartnerStatus = async (req, res) => {
  const status = asStr(req.body?.status);
  if (!["approved", "rejected"].includes(status)) throw new HttpError(400, "Status must be approved or rejected");
  const partner = await Partner.findByIdAndUpdate(req.params.id, { $set: { status } }, { returnDocument: "after" });
  if (!partner) throw new HttpError(404, "Application not found");
  res.json({ success: true, message: `Application ${status}`, partner });
};
