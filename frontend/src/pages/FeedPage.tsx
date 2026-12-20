import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  useQuery,
  useInfiniteQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Paper, Button, TextField, Chip, Skeleton, Alert } from "@mui/material";
import {
  SearchRounded,
  ChatBubbleOutlineRounded,
  LogoutRounded,
} from "@mui/icons-material";
import { api, message, type Feed } from "../api";
import { useAuth } from "../context/auth";
import { UserAvatar } from "../components/UserAvatar";
import { PostCard } from "../components/PostCard";
import { Composer } from "../components/PostComposer";
export function FeedPage({
  explore = false,
  profile = false,
}: {
  explore?: boolean;
  profile?: boolean;
}) {
  const queryClient = useQueryClient();
  const { user, setUser } = useAuth(),
    navigate = useNavigate(),
    [sort, setSort] = useState("newest"),
    [search, setSearch] = useState(""),
    [q, setQ] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQ(search), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const feed = useInfiniteQuery({
    queryKey: ["feed", profile ? "mine" : "public", sort, q, user?.id],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) =>
      (
        await api.get<Feed>(profile ? "/users/me/posts" : "/posts", {
          params: { sort, q, cursor: pageParam || undefined },
        })
      ).data,
    getNextPageParam: (last) => last.nextCursor || undefined,
    enabled: !profile || !!user,
  });
  const stats = useQuery({
    queryKey: ["stats", user?.id],
    queryFn: async () =>
      (
        await api.get<{ posts: number; likes: number; comments: number }>(
          "/users/me/stats",
        )
      ).data,
    enabled: profile && !!user,
  });
  if (profile && !user)
    return (
      <Paper className="card">
        <h2>Your profile</h2>
        <Button component={Link} to="/login">
          Sign in
        </Button>
      </Paper>
    );
  const posts = feed.data?.pages.flatMap((p) => p.items) || [];
  return (
    <>
      <div className="page-title">
        <div>
          <h1>
            {profile ? "Your profile" : explore ? "Explore" : "Social feed"}
          </h1>
          <p className="muted">
            {profile
              ? "Your space on SocialLoop"
              : explore
                ? "Find posts and people"
                : "Connect. Share. Engage."}
          </p>
        </div>
      </div>
      {profile && user && (
        <Paper variant="outlined" className="card">
          <div className="author">
            <UserAvatar name={user.username} />
            <div>
              <strong>{user.username}</strong>
              <p className="muted">{user.email}</p>
            </div>
          </div>
          <div className="profile-stats">
            {stats.data && (
              <>
                <span>{stats.data.posts} posts</span>
                <span>{stats.data.likes} likes</span>
                <span>{stats.data.comments} comments</span>
              </>
            )}
          </div>
          <Button
            startIcon={<LogoutRounded />}
            onClick={async () => {
              try {
                await api.post("/auth/logout");
              } finally {
                sessionStorage.removeItem("socialloop.token");
                setUser(null);
                queryClient.clear();
                navigate("/");
              }
            }}
          >
            Logout
          </Button>
        </Paper>
      )}
      {!profile && (
        <TextField
          fullWidth
          placeholder="Search posts or usernames"
          aria-label="Search posts"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          slotProps={{
            input: {
              startAdornment: (
                <SearchRounded sx={{ mr: 1, color: "text.secondary" }} />
              ),
            },
          }}
        />
      )}
      {!explore && !profile && <Composer />}
      <div className="filters">
        {[
          ["newest", "All posts"],
          ["liked", "Most liked"],
          ["commented", "Most commented"],
        ].map(([value, label]) => (
          <Chip
            key={value}
            label={label}
            clickable
            color={sort === value ? "primary" : "default"}
            variant={sort === value ? "filled" : "outlined"}
            onClick={() => setSort(value)}
          />
        ))}
      </div>
      {feed.isPending ? (
        <Skeleton variant="rounded" height={240} />
      ) : feed.isError ? (
        <Alert
          severity="error"
          action={<Button onClick={() => feed.refetch()}>Retry</Button>}
        >
          {message(feed.error)}
        </Alert>
      ) : posts.length === 0 ? (
        <Paper variant="outlined" className="card empty">
          <ChatBubbleOutlineRounded />
          <h2>No posts yet</h2>
          <p className="muted">
            {q
              ? "Try another search."
              : "Start the conversation by sharing a post."}
          </p>
        </Paper>
      ) : (
        posts.map((post) => <PostCard key={post._id} post={post} />)
      )}
      {feed.hasNextPage && (
        <Button
          fullWidth
          variant="outlined"
          disabled={feed.isFetchingNextPage}
          onClick={() => feed.fetchNextPage()}
        >
          Load more
        </Button>
      )}
    </>
  );
}
