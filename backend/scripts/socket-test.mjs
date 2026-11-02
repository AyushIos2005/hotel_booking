// Offline test of the realtime layer (no DB/Clerk/Gemini needed)
import http from "http";
import mongoose from "mongoose";
import { io as Client } from "socket.io-client";
import { initSocket, emitToRoom, emitToAll, emitToHotel } from "../realtime/socket.js";

mongoose.set("bufferCommands", false); // fail fast instead of waiting for a DB
const server = http.createServer();
initSocket(server);
await new Promise((r) => server.listen(0, r));
const url = `http://127.0.0.1:${server.address().port}`;
const roomId = new mongoose.Types.ObjectId().toString();

const a = Client(url); const b = Client(url);
await Promise.all([new Promise((r) => a.on("connect", r)), new Promise((r) => b.on("connect", r))]);
const got = { watcher: [], other: [], all: [], hotel: [] };
a.on("room:availability", (p) => got.watcher.push(p));
b.on("room:availability", (p) => got.other.push(p));
a.on("room:created", (p) => got.all.push("a")); b.on("room:created", (p) => got.all.push("b"));
a.on("booking:new", () => got.hotel.push("anon-leak"));

a.emit("room:watch", roomId);
a.emit("room:watch", "not-an-id"); // must be ignored
await new Promise((r) => setTimeout(r, 150));

emitToRoom(roomId, "room:availability", { roomId, booked: true });
emitToAll("room:created", { roomId });
emitToHotel("someHotel", "booking:new", { x: 1 });
await new Promise((r) => setTimeout(r, 150));

const chatErr = await new Promise((res) => { a.once("chat:error", res); a.emit("chat:send", { message: "hello" }); });
const emptyErr = await new Promise((res) => { a.once("chat:error", res); a.emit("chat:send", { message: "   " }); });

console.log("watcher got availability:", got.watcher.length === 1 ? "PASS" : "FAIL", got.watcher);
console.log("non-watcher isolated:    ", got.other.length === 0 ? "PASS" : "FAIL");
console.log("global broadcast to all: ", got.all.length === 2 ? "PASS" : "FAIL");
console.log("owner events not leaked: ", got.hotel.length === 0 ? "PASS" : "FAIL");
console.log("chat error path:         ", chatErr?.message ? "PASS" : "FAIL", chatErr);
console.log("empty message rejected:  ", emptyErr?.message ? "PASS" : "FAIL", emptyErr);
a.close(); b.close(); server.close(); process.exit(0);
