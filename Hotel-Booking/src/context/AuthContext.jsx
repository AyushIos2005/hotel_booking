// Copy to: Hotel-Booking/src/context/AuthContext.jsx  (replaces Clerk's useUser/useClerk/useAuth)
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "../api/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);

  const apply = useCallback((data) => {
    setUser(data?.user || null);
    setPermissions(data?.permissions || []);
  }, []);

  useEffect(() => {
    (async () => {
      try { apply((await api.get("/auth/me")).data); }
      catch {
        try { apply((await api.post("/auth/refresh")).data); } // access cookie expired -> use refresh cookie
        catch { apply(null); }
      } finally { setLoading(false); }
    })();
    const onExpired = () => apply(null);
    window.addEventListener("auth:expired", onExpired);
    return () => window.removeEventListener("auth:expired", onExpired);
  }, [apply]);

  const logout = useCallback(async () => {
    await api.post("/auth/logout").catch(() => {});
    apply(null);
  }, [apply]);

  // call after anything that changes the role (e.g. registering a hotel turns the user into hotelOwner)
  const refreshUser = useCallback(async () => apply((await api.get("/auth/me")).data), [apply]);

  // pick up role or approval changes made elsewhere when the tab is focused again
  useEffect(() => {
    if (!user?._id) return;
    const sync = () => refreshUser().catch(() => {});
    window.addEventListener("focus", sync);
    return () => window.removeEventListener("focus", sync);
  }, [user?._id, refreshUser]);

  const value = useMemo(
    () => ({
      user, loading, permissions, role: user?.role, isLoggedIn: !!user,
      isOwner: user?.role === "hotelOwner", isAdmin: user?.role === "admin",
      can: (p) => permissions.includes(p),
      setSession: apply, logout, refreshUser,
    }),
    [user, loading, permissions, apply, logout, refreshUser]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
