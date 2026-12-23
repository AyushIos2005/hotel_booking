import { Server } from "socket.io";
import { parseCookie } from "cookie";
import { verifyAccessToken } from "../services/token.service.js";
import mongoose from "mongoose";
import User from "../models/User.js";
import Hotel from "../models/Hotel.js";
import { prepareChat } from "../services/chat.service.js";
import { streamText } from "../services/ai.service.js";

let io = null;

// ---- emit helpers (no-ops if sockets are not initialised, e.g. in tests) ----
export const emitToHotel = (hotelId, event, payload) => io?.to(`hotel:${hotelId}`).emit(event, payload);
export const emitToRoom = (roomId, event, payload) => io?.to(`room:${roomId}`).emit(event, payload);
export const emitToUser = (userId, event, payload) => io?.to(`user:${userId}`).emit(event, payload);
export const emitToAll = (event, payload) => io?.emit(event, payload);

export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: { origin: (process.env.CLIENT_URL || "http://localhost:5173").split(",").map((s) => s.trim()), credentials: true },
  });

  // Auth is OPTIONAL: anonymous visitors can watch rooms and use the chatbot.
  // The httpOnly "at" cookie (sent because the client uses withCredentials) additionally
  // joins private rooms — owners get their hotel room, everyone gets their own user room.
  io.use(async (socket, next) => {
    try {
      const token = parseCookie(socket.handshake.headers.cookie || "").at;
      if (token) {
        const { sub } = verifyAccessToken(token);
        const user = await User.findById(sub).select("role isActive isVerified");
        if (user?.isActive && user.isVerified) { socket.data.userId = String(user._id); socket.data.role = user.role; }
      }
    } catch { /* missing/expired token -> anonymous */ }
    next();
  });

  io.on("connection", async (socket) => {
    const { userId } = socket.data;
    if (userId) {
      socket.join(`user:${userId}`);
      try {
        const hotel = ["hotelOwner", "admin"].includes(socket.data.role) && (await Hotel.findOne({ owner: userId }).select("_id"));
        if (hotel) socket.join(`hotel:${hotel._id}`);
      } catch (e) { console.error("socket owner lookup failed:", e.message); }
    }

    // Live availability for the room details page
    socket.on("room:watch", (roomId) => mongoose.isValidObjectId(roomId) && socket.join(`room:${roomId}`));
    socket.on("room:unwatch", (roomId) => socket.leave(`room:${roomId}`));

    // ---- Streaming AI concierge: chat:send -> chat:chunk* -> chat:done | chat:error ----
    let busy = false;
    let sent = [];
    socket.on("chat:send", async ({ message, history } = {}) => {
      const now = Date.now();
      sent = sent.filter((t) => now - t < 60_000);
      if (busy) return socket.emit("chat:error", { message: "Please wait for the current reply" });
      if (sent.length >= 10) return socket.emit("chat:error", { message: "Too many messages, slow down a little" });
      sent.push(now);
      busy = true;
      try {
        const prepared = await prepareChat({ message, history });
        if (!prepared) return socket.emit("chat:error", { message: "Message required" });
        for await (const text of streamText({ system: prepared.system, contents: prepared.contents })) {
          socket.emit("chat:chunk", { text });
        }
        socket.emit("chat:done", { rooms: prepared.rooms, filters: prepared.filters });
      } catch (err) {
        socket.emit("chat:error", { message: err.status ? err.message : "Something went wrong" });
      } finally {
        busy = false;
      }
    });
  });

  return io;
};
