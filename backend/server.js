import "dotenv/config";
import http from "http";
import app from "./app.js";
import connectDB from "./config/db.js";
import { initSocket } from "./realtime/socket.js";
import { validateAuthEnv } from "./config/auth.js";

validateAuthEnv(); // fail fast if secrets are missing/weak

const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
initSocket(server);

connectDB()
  .then(() => server.listen(PORT, () => console.log(`🚀 Server + Socket.IO running on http://localhost:${PORT}`)))
  .catch((e) => {
    console.error("Startup failed:", e.message);
    process.exit(1);
  });
