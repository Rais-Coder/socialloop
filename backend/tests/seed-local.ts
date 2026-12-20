import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";

// This optional seed targets only the local development API.
if (process.env.NODE_ENV === "production")
  throw new Error("Development seed only");
const endpoint = "http://localhost:4000/api/v1";
const suffix = randomBytes(3).toString("hex");
async function call(
  route: string,
  method = "GET",
  body?: BodyInit,
  token?: string,
) {
  const response = await fetch(endpoint + route, {
    method,
    body,
    headers: {
      ...(typeof body === "string"
        ? { "Content-Type": "application/json" }
        : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
  });
  if (!response.ok)
    throw new Error(
      "Seed request failed: " + route + " (" + response.status + ")",
    );
  return response.json();
}
async function register(name: string) {
  const username = name + "_" + suffix;
  return call(
    "/auth/register",
    "POST",
    JSON.stringify({
      username,
      email: username + "@example.test",
      password: randomBytes(24).toString("hex"),
    }),
  );
}
const alex = await register("alex"),
  morgan = await register("morgan");
const image = await readFile(
  path.resolve("../frontend/e2e/fixtures/weekend-sketch.png"),
);
const posts = [];
for (const [text, withImage] of [
  ["What are you learning this week?", false],
  ["", true],
  ["A little weekend landscape sketch.", true],
] as const) {
  const form = new FormData();
  form.append("text", text);
  if (withImage)
    form.append(
      "image",
      new Blob([image], { type: "image/png" }),
      "weekend-sketch.png",
    );
  posts.push(await call("/posts", "POST", form, alex.token));
}
await call("/posts/" + posts[0]._id + "/like", "PUT", undefined, morgan.token);
await call(
  "/posts/" + posts[0]._id + "/comments",
  "POST",
  JSON.stringify({ text: "I am practicing TypeScript!" }),
  morgan.token,
);
console.log(
  "Created 2 fictional users, 3 posts, 1 like and 1 comment in the local development API.",
);
