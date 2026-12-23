// Creates the indexes declared in the schemas and prints what MongoDB actually has
import "dotenv/config";
import mongoose from "mongoose";

await mongoose.connect(process.env.MONGODB_URI);
let failed = false;
for (const name of ["User", "Otp", "Captcha", "Partner", "Newsletter"]) {
  const { default: Model } = await import(`../models/${name}.js`);
  try {
    await Model.createIndexes();
    console.log(name, (await Model.collection.indexes()).map((i) => `${i.name}${i.unique ? " unique" : ""}${i.expireAfterSeconds !== undefined ? " ttl" : ""}`));
  } catch (e) { failed = true; console.error(name, "FAILED:", e.message); }
}
await mongoose.disconnect();
process.exit(failed ? 1 : 0);
