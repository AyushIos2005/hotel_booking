import Hotel from "../models/Hotel.js";

export const registerHotel = async (req, res) => {
  const { name, address, contact, city } = req.body;
  if (![name, address, contact, city].every((v) => String(v || "").trim()))
    return res.status(400).json({ success: false, message: "All fields are required" });

  if (await Hotel.exists({ owner: req.user._id }))
    return res.status(409).json({ success: false, message: "Hotel already registered" });

  const hotel = await Hotel.create({ name, address, contact: String(contact), city, owner: req.user._id });
  req.user.role = "hotelOwner";
  await req.user.save();
  res.status(201).json({ success: true, message: "Hotel registered successfully", hotel });
};

export const getMyHotel = async (req, res) => {
  res.json({ success: true, hotel: await Hotel.findOne({ owner: req.user._id }) });
};
