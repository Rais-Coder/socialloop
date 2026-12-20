import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Paper, Button, Divider, Alert } from "@mui/material";
import {
  FavoriteRounded,
  FavoriteBorderRounded,
  ChatBubbleOutlineRounded,
} from "@mui/icons-material";
import { api, message, type Post } from "../api";
import { useAuth } from "../context/auth";
import { UserAvatar } from "./UserAvatar";
import { updatePostCache } from "../hooks/postCache";
export function PostCard({
  post,
  detail = false,
}: {
  post: Post;
  detail?: boolean;
}) {
  const { user } = useAuth(),
    navigate = useNavigate(),
    query = useQueryClient(),
    [error, setError] = useState("");
  const liked = post.likes.some((l) => l.userId === user?.id);
  const mutation = useMutation({
    mutationFn: async () =>
      (await api[liked ? "delete" : "put"]("/posts/" + post._id + "/like"))
        .data as Post,
    onMutate: async () => {
      await Promise.all([
        query.cancelQueries({ queryKey: ["feed"] }),
        query.cancelQueries({ queryKey: ["post", post._id] }),
      ]);
      const next = {
        ...post,
        likesCount: post.likesCount + (liked ? -1 : 1),
        likes: liked
          ? post.likes.filter((l) => l.userId !== user!.id)
          : [
              ...post.likes,
              {
                userId: user!.id,
                username: user!.username,
                createdAt: new Date().toISOString(),
              },
            ],
      };
      updatePostCache(query, next);
      return post;
    },
    onSuccess: (data) => {
      updatePostCache(query, data);
      void query.invalidateQueries({ queryKey: ["stats"] });
    },
    onError: (e, _v, previous) => {
      if (previous) updatePostCache(query, previous);
      setError(message(e));
    },
  });
  return (
    <Paper component="article" variant="outlined" className="card post">
      <div className="author">
        <UserAvatar name={post.username} />
        <div>
          <strong>{post.username}</strong>
          <div className="muted">
            @{post.username} | {new Date(post.createdAt).toLocaleString()}
          </div>
        </div>
      </div>
      {post.text && <p className="post-text">{post.text}</p>}
      {post.imageUrl && (
        <img
          className="post-image"
          src={post.imageUrl}
          alt="Post attachment"
          loading="lazy"
        />
      )}
      <Divider />
      <div className="engagement">
        <Button
          aria-label={liked ? "Unlike post" : "Like post"}
          disabled={mutation.isPending}
          onClick={() => (user ? mutation.mutate() : navigate("/login"))}
          startIcon={liked ? <FavoriteRounded /> : <FavoriteBorderRounded />}
          sx={{ color: liked ? "#EC4899" : "text.secondary" }}
        >
          {post.likesCount} {post.likesCount === 1 ? "Like" : "Likes"}
        </Button>
        <Button
          component={Link}
          to={"/post/" + post._id}
          startIcon={<ChatBubbleOutlineRounded />}
          color="inherit"
        >
          {post.commentsCount}{" "}
          {post.commentsCount === 1 ? "Comment" : "Comments"}
        </Button>
      </div>
      {detail && post.likes.length > 0 && (
        <p className="muted">
          Liked by {post.likes.map((l) => l.username).join(", ")}
        </p>
      )}
      {error && <Alert severity="error">{error}</Alert>}
    </Paper>
  );
}
