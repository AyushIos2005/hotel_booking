import { PERMISSIONS } from "../config/rbac.js";

export const getUserData = async (req, res) => {
  const { role, recentSearchedCities, username, email, image } = req.user;
  res.json({ success: true, role, recentSearchedCities, permissions: PERMISSIONS[role] || [], user: { username, email, image } });
};

export const storeRecentSearch = async (req, res) => {
  const city = String(req.body.recentSearchedCity || "").trim().slice(0, 60);
  if (!city) return res.status(400).json({ success: false, message: "City required" });
  const list = req.user.recentSearchedCities.filter((c) => c.toLowerCase() !== city.toLowerCase());
  list.push(city);
  req.user.recentSearchedCities = list.slice(-3);
  await req.user.save();
  res.json({ success: true, recentSearchedCities: req.user.recentSearchedCities });
};
