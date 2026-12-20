import { mongoBinary } from "./mongo-binary.js";
import { afterAll, beforeAll, describe, it, expect } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { randomBytes } from "node:crypto";
import { createApp } from "../src/app.js";
import { User, Post } from "../src/models.js";
const app = createApp(
  randomBytes(32).toString("hex"),
  "http://localhost:5173",
  {
    async save() {
      return {
        imageUrl: "https://example.test/sample.png",
        imagePublicId: "synthetic",
      };
    },
    async remove() {},
  },
);
let mongo: MongoMemoryServer;
let token: string, other: string, postId: string;
const png = Buffer.from("89504e470d0a1a0a", "hex");
const auth = (token: string) => ({ Authorization: "Bearer " + token });
beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ binary: mongoBinary });
  await mongoose.connect(mongo.getUri("socialloop_test"));
  await Promise.all([User.init(), Post.init()]);
}, 120000);
afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});
describe("SocialLoop API", () => {
  it("health", async () => {
    expect((await request(app).get("/health")).status).toBe(200);
  });
  it("registers two users and hides password hashes", async () => {
    for (const username of ["alice", "bob"]) {
      const result = await request(app)
        .post("/api/v1/auth/register")
        .send({
          username,
          email: username + "@example.test",
          password: "TestPassword123!",
        });
      expect(result.status).toBe(201);
      expect(result.body.user.passwordHash).toBeUndefined();
      if (username === "alice") token = result.body.token;
      else other = result.body.token;
    }
  });
  it("rejects duplicate email and username", async () => {
    for (const input of [
      { username: "newname", email: "alice@example.test" },
      { username: "ALICE", email: "new@example.test" },
    ])
      expect(
        (
          await request(app)
            .post("/api/v1/auth/register")
            .send({ ...input, password: "TestPassword123!" })
        ).status,
      ).toBe(409);
  });
  it("validates login and identity", async () => {
    expect(
      (
        await request(app)
          .post("/api/v1/auth/login")
          .send({ email: "alice@example.test", password: "TestPassword123!" })
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .post("/api/v1/auth/login")
          .send({ email: "alice@example.test", password: "Incorrect123!" })
      ).status,
    ).toBe(401);
    expect(
      (await request(app).get("/api/v1/auth/me").set(auth(token))).body
        .username,
    ).toBe("alice");
  });
  it("rejects missing and invalid authentication", async () => {
    expect(
      (await request(app).post("/api/v1/posts").send({ text: "hello" })).status,
    ).toBe(401);
    expect(
      (
        await request(app)
          .post("/api/v1/posts")
          .set(auth("invalid"))
          .send({ text: "hello" })
      ).status,
    ).toBe(401);
  });
  it("creates all three post types", async () => {
    const text = await request(app)
      .post("/api/v1/posts")
      .set(auth(token))
      .field("text", "Hello community");
    expect(text.status).toBe(201);
    postId = text.body._id;
    for (const caption of ["", "Photo caption"]) {
      const result = await request(app)
        .post("/api/v1/posts")
        .set(auth(token))
        .field("text", caption)
        .attach("image", png, "sample.png");
      expect(result.status).toBe(201);
      expect(result.body.imageUrl).toContain("sample.png");
    }
  });
  it("rejects empty, invalid and oversized images", async () => {
    expect(
      (
        await request(app)
          .post("/api/v1/posts")
          .set(auth(other))
          .field("text", " ")
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .post("/api/v1/posts")
          .set(auth(other))
          .attach("image", Buffer.from("invalid"), "fake.png")
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .post("/api/v1/posts")
          .set(auth(other))
          .attach("image", Buffer.alloc(5 * 1024 * 1024 + 1), "large.png")
      ).status,
    ).toBe(400);
  });
  it("public feed has stable cursor pagination and search", async () => {
    const first = await request(app).get("/api/v1/posts?limit=2");
    expect(first.body.items).toHaveLength(2);
    const second = await request(app)
      .get("/api/v1/posts")
      .query({ cursor: first.body.nextCursor });
    expect(second.body.items).toHaveLength(1);
    expect(
      new Set([...first.body.items, ...second.body.items].map((p) => p._id))
        .size,
    ).toBe(3);
    expect(
      (await request(app).get("/api/v1/posts?q=community")).body.items,
    ).toHaveLength(1);
    expect(
      (await request(app).get("/api/v1/posts?q=alice")).body.items,
    ).toHaveLength(3);
  });
  it("atomically prevents duplicate concurrent likes", async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, () =>
        request(app)
          .put("/api/v1/posts/" + postId + "/like")
          .set(auth(other)),
      ),
    );
    expect(results.every((r) => r.status === 200)).toBe(true);
    const post = (await request(app).get("/api/v1/posts/" + postId)).body;
    expect(post.likesCount).toBe(1);
    expect(post.likes[0].username).toBe("bob");
    expect(
      (await request(app).get("/api/v1/posts?sort=liked")).body.items[0]._id,
    ).toBe(postId);
    expect(
      (
        await request(app)
          .delete("/api/v1/posts/" + postId + "/like")
          .set(auth(other))
      ).body.likesCount,
    ).toBe(0);
  });
  it("persists comment author and count; rejects blank comments", async () => {
    expect(
      (
        await request(app)
          .post("/api/v1/posts/" + postId + "/comments")
          .set(auth(other))
          .send({ text: " " })
      ).status,
    ).toBe(400);
    const result = await request(app)
      .post("/api/v1/posts/" + postId + "/comments")
      .set(auth(other))
      .send({ text: "Nice post", username: "spoof" });
    expect(result.status).toBe(201);
    expect(result.body.comment.username).toBe("bob");
    expect(result.body.post.commentsCount).toBe(1);
    expect(
      (await request(app).get("/api/v1/posts/" + postId + "/comments")).body
        .items[0].username,
    ).toBe("bob");
    expect(
      (await request(app).get("/api/v1/posts?sort=commented")).body.items[0]
        ._id,
    ).toBe(postId);
  });
  it("rejects invalid and missing IDs and unsupported modifications", async () => {
    expect((await request(app).get("/api/v1/posts/invalid")).status).toBe(400);
    expect(
      (await request(app).get("/api/v1/posts/000000000000000000000000")).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .delete("/api/v1/posts/" + postId)
          .set(auth(other))
      ).status,
    ).toBe(404);
  });
  it("stores concurrent comments without losing counts", async () => {
    const results = await Promise.all(
      Array.from({ length: 4 }, (_, index) =>
        request(app)
          .post("/api/v1/posts/" + postId + "/comments")
          .set(auth(other))
          .send({ text: "Concurrent comment " + index }),
      ),
    );
    expect(results.every((result) => result.status === 201)).toBe(true);
    const detail = await request(app).get("/api/v1/posts/" + postId);
    const comments = await request(app).get(
      "/api/v1/posts/" + postId + "/comments",
    );
    expect(detail.body.commentsCount).toBe(5);
    expect(comments.body.items).toHaveLength(5);
    expect(
      comments.body.items.every(
        (item: { username: string }) => item.username === "bob",
      ),
    ).toBe(true);
  });
  it("returns real profile statistics for the authenticated author", async () => {
    const result = await request(app)
      .get("/api/v1/users/me/stats")
      .set(auth(token));
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ posts: 3, likes: 0, comments: 5 });
    const ownPosts = await request(app)
      .get("/api/v1/users/me/posts")
      .set(auth(other));
    expect(ownPosts.body.items).toHaveLength(0);
  });
  it("rejects malformed JSON and protected guest requests", async () => {
    const malformed = await request(app)
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send("{");
    expect(malformed.status).toBe(400);
    expect(
      (await request(app).put("/api/v1/posts/" + postId + "/like")).status,
    ).toBe(401);
    expect(
      (
        await request(app)
          .post("/api/v1/posts/" + postId + "/comments")
          .send({ text: "guest" })
      ).status,
    ).toBe(401);
  });
  it("uses exactly two collections", async () => {
    expect(
      (await mongoose.connection.db!.listCollections().toArray())
        .map((c) => c.name)
        .sort(),
    ).toEqual(["posts", "users"]);
  });
});
