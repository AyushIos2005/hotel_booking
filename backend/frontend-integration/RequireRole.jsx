// Copy to: Hotel-Booking/src/components/RequireRole.jsx
// <Route path="/owner" element={<RequireRole roles={["hotelOwner"]}><Layout/></RequireRole>}> ...
// <Route path="/admin" element={<RequireRole roles={["admin"]}><AdminLayout/></RequireRole>}> ...
// Note: this only hides UI — the real enforcement is RBAC on the server.
import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const RequireRole = ({ roles, children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="p-10 text-center text-gray-500">Loading…</div>;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
};

export default RequireRole;
