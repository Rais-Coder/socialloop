import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Paper, TextField, Button, Alert, IconButton } from "@mui/material";
import { ImageRounded, CloseRounded, SendRounded } from "@mui/icons-material";
import { api, message } from "../api";
import { useAuth } from "../context/auth";
import { UserAvatar } from "./UserAvatar";
export function Composer() {
  const { user } = useAuth(),
    navigate = useNavigate(),
    query = useQueryClient();
  const [text, setText] = useState(""),
    [file, setFile] = useState<File | null>(null),
    [preview, setPreview] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const mutation = useMutation({
    mutationFn: async () => {
      const body = new FormData();
      body.append("text", text);
      if (file) body.append("image", file);
      await api.post("/posts", body);
    },
    onSuccess: () => {
      setText("");
      setFile(null);
      setError("");
      void query.invalidateQueries({ queryKey: ["feed"] });
      void query.invalidateQueries({ queryKey: ["stats"] });
    },
    onError: (e) => setError(message(e)),
  });
  return (
    <Paper variant="outlined" className="card composer" id="composer">
      <h2>Create post</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!user) {
            navigate("/login");
            return;
          }
          if (!text.trim() && !file) {
            setError("Add text or an image");
            return;
          }
          mutation.mutate();
        }}
      >
        <div className="compose-input">
          <UserAvatar name={user?.username || "Guest"} />
          <TextField
            aria-label="Post text"
            placeholder="What's on your mind?"
            multiline
            minRows={3}
            fullWidth
            variant="standard"
            value={text}
            onChange={(e) => setText(e.target.value)}
            inputProps={{ maxLength: 2000 }}
          />
        </div>
        {preview && (
          <div className="preview">
            <img src={preview} alt="Selected image" />
            <IconButton aria-label="Remove image" onClick={() => setFile(null)}>
              <CloseRounded />
            </IconButton>
          </div>
        )}
        {error && <Alert severity="error">{error}</Alert>}
        <div className="compose-actions">
          <Button component="label" startIcon={<ImageRounded />}>
            Photo
            <input
              hidden
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const selected = e.target.files?.[0];
                if (selected) {
                  if (
                    selected.size > 5 * 1024 * 1024 ||
                    !["image/jpeg", "image/png", "image/webp"].includes(
                      selected.type,
                    )
                  ) {
                    setError("Choose a JPEG, PNG or WebP under 5 MB");
                    return;
                  }
                  setFile(selected);
                  setError("");
                }
                e.target.value = "";
              }}
            />
          </Button>
          <span className="muted counter">{text.length}/2000</span>
          <Button
            type="submit"
            variant="contained"
            endIcon={<SendRounded />}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Posting..." : "Post"}
          </Button>
        </div>
      </form>
    </Paper>
  );
}
