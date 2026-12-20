import { mongoBinary } from "./mongo-binary.js";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { randomBytes } from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";
const directory = path.resolve("../.dist/local-mongo");
await mkdir(directory, { recursive: true });
const mongo = await MongoMemoryServer.create({
  binary: mongoBinary,
  instance: { dbPath: directory, storageEngine: "wiredTiger" },
});
process.env.MONGODB_URI = mongo.getUri("socialloop_local");
process.env.JWT_SECRET = randomBytes(32).toString("hex");
process.env.CLIENT_ORIGIN = "http://localhost:5173";
process.env.LOCAL_IMAGE_STORAGE = "true";
process.env.PORT = "4000";
process.env.NODE_ENV = "development";
const { server } = await import("../src/server.js");
let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  server.close();
  await mongoose.disconnect();
  await mongo.stop({ doCleanup: false });
  process.exit(0);
}
process.removeAllListeners("SIGINT");
process.removeAllListeners("SIGTERM");
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
