import "dotenv/config";
import mongoose from "mongoose";
import { User, Post } from "../src/models.js";
import { removeAndVerifyCloudImage } from "./cloud-cleanup.js";

// Recovery for an interrupted controlled smoke test. Only its exact generated
// suffix is accepted; no wildcard or broad collection cleanup is permitted.
const suffix = process.argv[2] ?? "";
if (!/^[a-f0-9]{16}$/.test(suffix))
  throw new Error("An exact smoke suffix is required");
const names = ["smoke_a_" + suffix, "smoke_b_" + suffix];
const identities = names.map((username) => ({
  username,
  email: username + "@example.test",
}));
try {
  const uri = process.env.MONGODB_URI;
  if (
    !uri?.startsWith("mongodb+srv://") ||
    process.env.LOCAL_IMAGE_STORAGE !== "false"
  )
    throw new Error("Real-service configuration required");
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  if (mongoose.connection.db?.databaseName !== "socialloop")
    throw new Error("Unexpected database");
  const users = await User.find({ $or: identities }).select("_id");
  const ids = users.map((user) => user._id);
  const posts = await Post.find({ authorId: { $in: ids } }).select(
    "_id imagePublicId",
  );
  for (const post of posts)
    if (post.imagePublicId) await removeAndVerifyCloudImage(post.imagePublicId);
  await Post.deleteMany({
    _id: { $in: posts.map((post) => post._id) },
    authorId: { $in: ids },
  });
  await User.deleteMany({ _id: { $in: ids }, $or: identities });
  const remainingUsers = await User.countDocuments({ $or: identities });
  const remainingPosts = await Post.countDocuments({ authorId: { $in: ids } });
  console.log(
    JSON.stringify({
      matchedUsers: users.length,
      matchedPosts: posts.length,
      verifiedImageRemovals: posts.filter((post) => post.imagePublicId).length,
      remainingUsers,
      remainingPosts,
    }),
  );
  if (remainingUsers || remainingPosts) process.exitCode = 1;
} catch {
  console.error("Exact smoke cleanup could not be verified");
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
