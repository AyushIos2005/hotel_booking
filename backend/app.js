import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import routes from "./routes/index.js";
import { notFound, errorHandler } from "./middleware/error.js";

const app = express();
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1); // real client IP behind Nginx/Render/etc.

app.use(helmet());
app.use(
  cors({
    origin: (process.env.CLIENT_URL || "http://localhost:5173").split(",").map((s) => s.trim()),
    credentials: true, // needed for the httpOnly auth cookies
  })
);
app.use(express.json({ limit: "1mb" }));
if (process.env.NODE_ENV !== "test") app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));
app.use(cookieParser());
app.use((req, _res, next) => { req.body ??= {}; next(); }); // Express 5 leaves it undefined without a JSON body

app.use("/api", routes);
app.use(notFound);
app.use(errorHandler);

export default app;
