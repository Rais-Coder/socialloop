import mongoose from "mongoose";
const { Schema } = mongoose;
const userSchema = new Schema(
  {
    username: { type: String, required: true },
    normalizedUsername: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true, collection: "users" },
);
const likeSchema = new Schema(
  { userId: Schema.Types.ObjectId, username: String, createdAt: Date },
  { _id: false },
);
const commentSchema = new Schema({
  userId: Schema.Types.ObjectId,
  username: String,
  text: String,
  createdAt: Date,
});
const postSchema = new Schema(
  {
    authorId: { type: Schema.Types.ObjectId, required: true },
    username: { type: String, required: true },
    text: { type: String, default: "" },
    imageUrl: String,
    imagePublicId: String,
    likes: { type: [likeSchema], default: [] },
    comments: { type: [commentSchema], default: [] },
    likesCount: { type: Number, default: 0 },
    commentsCount: { type: Number, default: 0 },
  },
  { timestamps: true, collection: "posts" },
);
postSchema.index({ createdAt: -1, _id: -1 });
postSchema.index({ authorId: 1, createdAt: -1, _id: -1 });
postSchema.index({ likesCount: -1, createdAt: -1, _id: -1 });
postSchema.index({ commentsCount: -1, createdAt: -1, _id: -1 });
export const User = mongoose.model("User", userSchema);
export const Post = mongoose.model("Post", postSchema);
