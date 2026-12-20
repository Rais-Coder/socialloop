import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Paper,
  Button,
  TextField,
  Skeleton,
  Alert,
  IconButton,
  Stack,
} from "@mui/material";
import { ArrowBackRounded, SendRounded } from "@mui/icons-material";
import { api, message, type Post, type Comment } from "../api";
import { useAuth } from "../context/auth";
import { UserAvatar } from "../components/UserAvatar";
import { PostCard } from "../components/PostCard";
import { updatePostCache } from "../hooks/postCache";
export function Detail() {
  const { id } = useParams(),
    { user } = useAuth(),
    navigate = useNavigate(),
    query = useQueryClient(),
    [text, setText] = useState(""),
    [error, setError] = useState(""),
    [page, setPage] = useState(1);
  const post = useQuery({
    queryKey: ["post", id],
    queryFn: async () => (await api.get<Post>("/posts/" + id)).data,
  });
  const comments = useQuery({
    queryKey: ["comments", id, page],
    queryFn: async () =>
      (
        await api.get<{ items: Comment[]; total: number }>(
          "/posts/" + id + "/comments",
          { params: { page } },
        )
      ).data,
  });
  const mutation = useMutation({
    mutationFn: async () =>
      (await api.post("/posts/" + id + "/comments", { text })).data as {
        comment: Comment;
        post: Post;
      },
    onMutate: async () => {
      await query.cancelQueries({ queryKey: ["comments", id] });
      await query.cancelQueries({ queryKey: ["post", id] });
      await query.cancelQueries({ queryKey: ["feed"] });
      const previous = post.data;
      const old = comments.data;
      if (previous)
        updatePostCache(query, {
          ...previous,
          commentsCount: previous.commentsCount + 1,
        });
      if (old)
        query.setQueryData(["comments", id, page], {
          items: [
            ...old.items,
            {
              _id: "pending",
              userId: user!.id,
              username: user!.username,
              text,
              createdAt: new Date().toISOString(),
            },
          ],
          total: old.total + 1,
        });
      return { previous, old };
    },
    onSuccess: (data) => {
      updatePostCache(query, data.post);
      setText("");
      setError("");
      void query.invalidateQueries({ queryKey: ["comments", id] });
      void query.invalidateQueries({ queryKey: ["stats"] });
    },
    onError: (e, _v, state) => {
      if (state?.previous) updatePostCache(query, state.previous);
      if (state?.old) query.setQueryData(["comments", id, page], state.old);
      setError(message(e));
    },
  });
  return (
    <>
      <Button component={Link} to="/" startIcon={<ArrowBackRounded />}>
        Back to feed
      </Button>
      <h1>Conversation</h1>
      {post.isPending ? (
        <Skeleton height={250} />
      ) : post.isError ? (
        <Alert severity="error">{message(post.error)}</Alert>
      ) : (
        <PostCard post={post.data} detail />
      )}
      <Paper className="card" variant="outlined">
        <h2>Comments</h2>
        {comments.isPending ? (
          <Skeleton />
        ) : comments.isError ? (
          <Alert severity="error">{message(comments.error)}</Alert>
        ) : comments.data.items.length === 0 ? (
          <p className="muted">Be the first to comment.</p>
        ) : (
          comments.data.items.map((c) => (
            <div className="comment" key={c._id}>
              <UserAvatar name={c.username} />
              <div>
                <strong>{c.username}</strong>
                <p>{c.text}</p>
                <small className="muted">
                  {c._id === "pending"
                    ? "Sending..."
                    : new Date(c.createdAt).toLocaleString()}
                </small>
              </div>
            </div>
          ))
        )}
        <Stack direction="row">
          {page > 1 && (
            <Button onClick={() => setPage(page - 1)}>Previous</Button>
          )}
          {(comments.data?.total || 0) > page * 20 && (
            <Button onClick={() => setPage(page + 1)}>Next</Button>
          )}
        </Stack>
        <form
          className="comment-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!user) {
              navigate("/login");
              return;
            }
            if (text.trim()) mutation.mutate();
          }}
        >
          <TextField
            id="comment-text"
            fullWidth
            label="Write a comment"
            value={text}
            onChange={(e) => setText(e.target.value)}
            inputProps={{ maxLength: 500 }}
          />
          <IconButton
            type="submit"
            aria-label="Send comment"
            color="primary"
            disabled={!text.trim() || mutation.isPending}
          >
            <SendRounded />
          </IconButton>
        </form>
        {error && <Alert severity="error">{error}</Alert>}
      </Paper>
    </>
  );
}
