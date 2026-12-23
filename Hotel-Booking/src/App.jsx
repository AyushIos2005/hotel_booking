import React, { useEffect, useState } from "react";
import Navbar from "./components/Navbar";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Home from "./pages/Home";
import Footer from "./components/Footer";
import AllRooms from "./pages/AllRooms";
import RoomDetails from "./pages/RoomDetails";
import MyBooking from "./pages/MyBooking";
import HotelReg from "./components/HotelReg";
import Layout from "./pages/hotelOwner/Layout";
import Dashboard from "./pages/hotelOwner/Dashboard";
import AddRoom from "./pages/hotelOwner/AddRoom";
import ListRoom from "./pages/hotelOwner/ListRoom";
import { Login, Register, ForgotPassword, ChangePassword } from "./pages/auth/AuthPages";
import RequireRole from "./components/RequireRole";
import AIChatWidget from "./components/AIChatWidget";
import Partners from "./pages/Partners";
import AdminPartners from "./pages/AdminPartners";
import Unsubscribe from "./pages/Unsubscribe";
import InfoPage from "./pages/InfoPage";
import { PAGES } from "./pages/infoContent";

const App = () => {
  const location = useLocation();
  const isOwnerPath = location.pathname.startsWith("/owner");
  const isAuthPath = ["/login", "/register", "/forgot-password"].includes(location.pathname);
  const [showHotelReg, setShowHotelReg] = useState(false);

  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);

  return (
    <div>
      {/* Navbar only for user pages */}
      {!isOwnerPath && <Navbar onListHotel={() => setShowHotelReg(true)} />}

      {showHotelReg && <HotelReg onClose={() => setShowHotelReg(false)} />}

      <div className={`${isOwnerPath ? "min-h-screen" : "min-h-[70vh]"}`}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/rooms" element={<AllRooms />} />
          <Route path="/rooms/:id" element={<RoomDetails />} />

          {/* Company, support, legal */}
          <Route path="/unsubscribe" element={<Unsubscribe />} />
          <Route path="/partners" element={<Partners />} />
          {Object.keys(PAGES).map((slug) => <Route key={slug} path={`/${slug}`} element={<InfoPage slug={slug} />} />)}

          {/* Admin (server enforces RBAC; this only hides UI) */}
          <Route path="/admin" element={<Navigate to="/admin/partners" replace />} />
          <Route path="/admin/partners" element={<RequireRole roles={["admin"]}><AdminPartners /></RequireRole>} />

          {/* Auth */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/change-password" element={<RequireRole><ChangePassword /></RequireRole>} />

          {/* Logged-in user */}
          <Route path="/my-bookings" element={<RequireRole><MyBooking /></RequireRole>} />

          {/* Owner Routes */}
          <Route path="/owner" element={<RequireRole roles={["hotelOwner", "admin"]}><Layout /></RequireRole>}>
            <Route index element={<Dashboard />} />
            <Route path="add-room" element={<AddRoom />} />
            <Route path="list-room" element={<ListRoom />} />
          </Route>
        </Routes>
      </div>

      {/* Footer + AI chat only for user pages */}
      {!isOwnerPath && !isAuthPath && <Footer />}
      {!isOwnerPath && <AIChatWidget />}
    </div>
  );
};

export default App;
