// Copy to: Hotel-Booking/src/components/UserMenu.jsx — replaces Clerk's <UserButton/>
import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const UserMenu = () => {
  const { user, isOwner, isAdmin, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  if (!user) return null;

  const item = "block w-full px-4 py-2 text-left text-sm hover:bg-gray-100 cursor-pointer";
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} aria-label="Account menu"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-black text-white cursor-pointer">
        {user.image ? <img src={user.image} alt="" className="h-9 w-9 rounded-full object-cover" /> : user.username[0].toUpperCase()}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-52 overflow-hidden rounded-lg bg-white text-gray-800 shadow-xl" onClick={() => setOpen(false)}>
          <div className="border-b px-4 py-2"><p className="truncate text-sm font-medium">{user.username}</p><p className="truncate text-xs text-gray-500">{user.email}</p></div>
          <Link to="/my-bookings" className={item}>My Bookings</Link>
          {isOwner && <Link to="/owner" className={item}>Owner Dashboard</Link>}
          {isAdmin && <Link to="/admin" className={item}>Admin Panel</Link>}
          <Link to="/change-password" className={item}>Change Password</Link>
          <button className={`${item} text-red-600`} onClick={async () => { await logout(); navigate("/"); }}>Log out</button>
        </div>
      )}
    </div>
  );
};

export default UserMenu;
