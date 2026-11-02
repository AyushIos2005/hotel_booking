import mongoose from "mongoose";

const connectDB = async () => {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI missing in .env");
  mongoose.connection.on("connected", () => console.log("✅ MongoDB connected"));
  mongoose.connection.on("error", (e) => console.error("❌ MongoDB error:", e.message));
  await mongoose.connect(process.env.MONGODB_URI);
};

export default connectDB;
