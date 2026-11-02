// Copy to: Hotel-Booking/src/api/socket.jsx
// Frontend: npm i socket.io-client      .env: VITE_SOCKET_URL=http://localhost:5000
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { useAuth } from "../context/AuthContext";
import { api } from "./api";

const SocketContext = createContext(null);
const URL = import.meta.env.VITE_SOCKET_URL || "http://localhost:5000";

// main.jsx:  <AuthProvider><SocketProvider><BrowserRouter><App/></BrowserRouter></SocketProvider></AuthProvider>
export const SocketProvider = ({ children }) => {
  const { user, loading } = useAuth();
  const [socket, setSocket] = useState(null);
  const userId = user?._id;

  useEffect(() => {
    if (loading) return;
    // withCredentials => the httpOnly auth cookie is sent, so the server knows who (and which role) we are.
    // Reconnect whenever the logged-in user changes so owners join/leave their private hotel room.
    const s = io(URL, { withCredentials: true });
    s.io.on("reconnect_attempt", () => api.post("/auth/refresh").catch(() => {})); // refresh an expired cookie before retrying
    setSocket(s);
    return () => s.close();
  }, [loading, userId]);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
};

export const useSocket = () => useContext(SocketContext);

// Subscribe to a server event for the lifetime of a component
export const useLiveEvent = (event, handler) => {
  const socket = useSocket();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!socket) return;
    const fn = (...args) => ref.current(...args);
    socket.on(event, fn);
    return () => socket.off(event, fn);
  }, [socket, event]);
};
