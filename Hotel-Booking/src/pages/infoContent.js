export const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || "support@quickstay.com";

// Describes only what the app does. Have the legal pages reviewed before launch.
export const PAGES = {
  about: { title: "About Us", intro: "QuickStay is a hotel booking website where guests find rooms and hotel owners list them.", sections: [
    ["For guests", "Browse rooms, check availability for your dates, book, and manage your bookings from your account."],
    ["For hotel owners", "Register your hotel, add rooms and follow bookings on your dashboard."]] },
  careers: { title: "Careers", intro: "There are no openings listed here at the moment.", sections: [["Get in touch", "You are welcome to email us about working with QuickStay."]] },
  press: { title: "Press & Media", intro: "No press releases have been published yet.", sections: [["Media enquiries", "Send media questions to the address below."]] },
  blog: { title: "Travel Blog", intro: "No articles have been published yet." },
  help: { title: "Help Center", intro: "Start here for common tasks.", sections: [
    ["Book a room", "Open Hotels, choose a room, check your dates, then book while signed in."],
    ["Manage a booking", "Open My Bookings to see or cancel your reservations."],
    ["Account access", "Use Forgot password on the sign-in page to reset your password."]] },
  faqs: { title: "FAQs", intro: "Quick answers.", sections: [
    ["Do I need an account to book?", "Yes. You can browse without one, but booking requires signing in."],
    ["Can I cancel a booking?", "You can cancel from My Bookings before the check-in date."],
    ["How do I list my hotel?", "Register your hotel from your account. You can also apply on the Partner With Us page."]] },
  safety: { title: "Safety Information", intro: "Some general precautions when booking and travelling.", sections: [
    ["Protect your account", "Never share your password or one-time codes with anyone."],
    ["Before you travel", "Check the property address and arrange how you will get there."],
    ["In an emergency", "Contact local emergency services first."]] },
  "cancellation-policy": { title: "Cancellation & Refund Policy", intro: "How cancellation currently works on QuickStay.", sections: [
    ["Cancelling", "Signed-in guests can cancel their own booking before the check-in date. Cancellation is not available online from the check-in date onwards."],
    ["Refunds", "This page does not set out refund terms. Email us about any payment you have made."]] },
  contact: { title: "Contact Us", intro: "Email our support team. Include your booking details if your question is about a reservation." },
  accessibility: { title: "Accessibility", intro: "We want QuickStay to be usable by everyone.", sections: [
    ["Report a problem", "If something is hard to use, email us the page and what went wrong."],
    ["Property access needs", "Confirm step-free access and other requirements with the property before you travel."]] },
  privacy: { title: "Privacy Policy", intro: "A summary of the information this website handles.", sections: [
    ["What we collect", "Account details, bookings, hotel and room information, newsletter email addresses and partner applications."],
    ["Services involved", "Room images are stored with Cloudinary. AI features send what you type to Google’s Gemini service."],
    ["Your requests", "Email us to ask about, correct or delete your information, or use the link in our email to unsubscribe."]] },
  terms: { title: "Terms & Conditions", intro: "Basic conditions for using QuickStay.", sections: [
    ["Your account", "Give accurate information and keep your sign-in details secure."],
    ["Listings", "Hotel owners are responsible for the accuracy of their listings."],
    ["Acceptable use", "Do not misuse the site or try to access other people’s data."]] },
  cookies: { title: "Cookie Policy", intro: "QuickStay uses cookies to keep you signed in.", sections: [
    ["Sign-in cookies", "Two HTTP-only cookies hold your session. Blocking them prevents you from staying signed in."]] },
  sitemap: { title: "Sitemap", intro: "All main pages." },
};
