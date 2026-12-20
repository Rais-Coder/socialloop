import { mongoBinary } from "./mongo-binary.js";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { randomBytes } from "node:crypto";
import { createApp } from "../src/app.js";
import { User, Post } from "../src/models.js";
const mongo = await MongoMemoryServer.create({ binary: mongoBinary });
await mongoose.connect(mongo.getUri("socialloop_browser_test"));
await Promise.all([User.init(), Post.init()]);
const server = createApp(
  randomBytes(32).toString("hex"),
  "http://127.0.0.1:5174",
  {
    async save(buffer) {
      return {
        imageUrl: "data:image/png;base64," + buffer.toString("base64"),
        imagePublicId: "test-" + randomBytes(8).toString("hex"),
      };
    },
    async remove() {},
  },
).listen(4001, "127.0.0.1");
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () =>
    server.close(
      () =>
        void mongoose
          .disconnect()
          .then(() => mongo.stop())
          .then(() => process.exit(0)),
    ),
  );
