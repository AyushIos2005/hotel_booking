import Hotel from "../models/Hotel.js";
import Partner from "../models/Partner.js";

export const registerHotel = async (req, res) => {
  const { name, address, contact, city } = req.body;
  if (![name, address, contact, city].every((v) => String(v || "").trim()))
    return res.status(400).json({ success: false, message: "All fields are required" });

  if (await Hotel.exists({ owner: req.user._id }))
    return res.status(409).json({ success: false, message: "Hotel already registered" });

  // Becoming an owner needs an admin-approved partner application for this account's verified email
  const isAdmin = req.user.role === "admin";
  if (!isAdmin && !(await Partner.exists({ email: req.user.email, status: "approved" })))
    return res.status(403).json({ success: false, code: "PARTNER_APPROVAL_REQUIRED", message: "Apply on Partner With Us using your account email. You can register after an admin approves it." });

  const hotel = await Hotel.create({ name, address, contact: String(contact), city, owner: req.user._id });
  if (!isAdmin) { // never downgrade an admin
    req.user.role = "hotelOwner";
    await req.user.save();
  }
  res.status(201).json({ success: true, message: "Hotel registered successfully", hotel });
};

export const getMyHotel = async (req, res) => {
  res.json({ success: true, hotel: await Hotel.findOne({ owner: req.user._id }) });
};
