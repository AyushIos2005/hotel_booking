import ContactUs from "../models/ContactUs.js";

// POST /api/contact
export const contactForm = async (req, res) => {
  const { name, email, subject, message } = req.body;
  if (!name || !email || !subject || !message) {
    return res.status(400).json({ success: false, message: "All fields are required" });
  }
  
  try {
    const contact = await ContactUs.create({ name, email, subject, message });
    res.status(201).json({ success: true, message: "Message sent successfully", contact });
    }
    catch (error) {
    console.error("Error saving contact message:", error);
    res.status(500).json({ success: false, message: "Server error. Please try again later." });
    }
};
