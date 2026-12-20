import "dotenv/config";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { User, Post } from "../src/models.js";
import { cloudImageStorage } from "../src/services/cloudImageStorage.js";
import { removeAndVerifyCloudImage } from "./cloud-cleanup.js";

function safeError(error: unknown) {
  const e = error as {
    name?: string;
    code?: string | number;
    http_code?: number;
    error?: { http_code?: number };
    message?: string;
  };
  const message = e.message ?? "";
  const category = /auth|unauthorized|forbidden/i.test(message)
    ? "authentication/authorization"
    : /DNS|ENOTFOUND|querySrv/i.test(message)
      ? "DNS discovery"
      : /timeout|server selection|ECONNREFUSED/i.test(message)
        ? "network/server selection"
        : /certificate|TLS|SSL/i.test(message)
          ? "TLS"
          : "service error";
  return {
    name: e.name,
    code: e.code ?? e.http_code ?? e.error?.http_code,
    category,
  };
}
let failed = false;
const atlasAttemptStart = performance.now();
try {
  const uri = process.env.MONGODB_URI;
  if (!uri || !uri.startsWith("mongodb+srv://"))
    throw new Error("Atlas SRV configuration is required");
  const start = performance.now();
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  const connectMs = Math.round(performance.now() - start);
  const db = mongoose.connection.db!;
  const pingStart = performance.now();
  await db.command({ ping: 1 });
  const pingMs = Math.round(performance.now() - pingStart);
  if (db.databaseName !== "socialloop")
    throw new Error("Unexpected database name");
  const status = await db.command({ connectionStatus: 1 });
  const readWrite = status.authInfo.authenticatedUserRoles.some(
    (role: { role: string; db: string }) =>
      role.role === "readWrite" && role.db === "socialloop",
  );
  if (!readWrite) throw new Error("Expected application readWrite role absent");
  await Promise.all([User.init(), Post.init()]);
  const collections = (await db.listCollections().toArray())
    .map((c) => c.name)
    .sort();
  if (collections.join(",") !== "posts,users")
    throw new Error("Unexpected application collections");
  console.log(
    JSON.stringify({
      service: "Atlas",
      status: "PASS",
      database: db.databaseName,
      collections,
      readWrite,
      connectMs,
      pingMs,
    }),
  );
} catch (error) {
  failed = true;
  console.log(
    JSON.stringify({
      service: "Atlas",
      status: "FAIL",
      attemptMs: Math.round(performance.now() - atlasAttemptStart),
      error: safeError(error),
    }),
  );
} finally {
  await mongoose.disconnect();
}
let imageId: string | undefined;
const requestedId = "connectivity-" + randomUUID();
try {
  if (
    !process.env.CLOUDINARY_URL ||
    process.env.LOCAL_IMAGE_STORAGE !== "false"
  )
    throw new Error("Cloudinary configuration or local storage mode invalid");
  const start = performance.now();
  const ping = await cloudinary.api.ping();
  if (ping.status !== "ok") throw new Error("Cloudinary ping failed");
  console.log(
    JSON.stringify({
      service: "Cloudinary authenticated ping",
      status: "PASS",
      latencyMs: Math.round(performance.now() - start),
    }),
  );
  const image = await cloudImageStorage.save(
    await readFile("../frontend/e2e/fixtures/weekend-sketch.png"),
    requestedId,
  );
  imageId = image.imagePublicId;
  if (!image.imageUrl.startsWith("https://"))
    throw new Error("HTTPS delivery URL required");
  const result = await fetch(image.imageUrl, {
    signal: AbortSignal.timeout(20000),
  });
  if (!result.ok || !result.headers.get("content-type")?.startsWith("image/"))
    throw new Error("Image delivery failed");
  await result.arrayBuffer();
  console.log(
    JSON.stringify({
      service: "Cloudinary image upload and HTTPS delivery",
      status: "PASS",
      httpStatus: result.status,
    }),
  );
} catch (error) {
  failed = true;
  console.log(
    JSON.stringify({
      service: "Cloudinary verification",
      status: "FAIL",
      error: safeError(error),
    }),
  );
} finally {
  if (imageId) {
    try {
      await removeAndVerifyCloudImage(imageId);
      console.log(
        JSON.stringify({
          service: "Cloudinary diagnostic cleanup",
          status: "PASS",
        }),
      );
    } catch (error) {
      failed = true;
      console.log(
        JSON.stringify({
          service: "Cloudinary cleanup",
          status: "FAIL",
          error: safeError(error),
        }),
      );
    }
  }
}
if (failed) process.exitCode = 1;
