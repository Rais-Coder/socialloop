import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Paper, TextField, Button, Alert, IconButton } from "@mui/material";
import { Visibility, VisibilityOff } from "@mui/icons-material";
import { api, message } from "../api";
import { useAuth } from "../context/auth";
import { Brand } from "../components/Brand";
export function AuthPage({ signup = false }: { signup?: boolean }) {
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState(""),
    [visible, setVisible] = useState(false),
    [error, setError] = useState("");
  const { setUser } = useAuth(),
    navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: async () => {
      if (signup && password !== confirm)
        throw new Error("Passwords do not match");
      return (
        await api.post(signup ? "/auth/register" : "/auth/login", {
          username: name,
          email,
          password,
        })
      ).data;
    },
    onSuccess: (data) => {
      sessionStorage.setItem("socialloop.token", data.token);
      setUser(data.user);
      navigate("/");
    },
    onError: (e) =>
      setError(
        e instanceof Error && e.message === "Passwords do not match"
          ? e.message
          : message(e),
      ),
  });
  return (
    <Paper className="auth card" variant="outlined">
      <Brand />
      <h1>{signup ? "Create your account" : "Welcome back"}</h1>
      <p className="muted">
        {signup
          ? "Connect with your community."
          : "Sign in to share and join the conversation."}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError("");
          mutation.mutate();
        }}
      >
        {error && <Alert severity="error">{error}</Alert>}
        {signup && (
          <TextField
            required
            id="username"
            label="Username"
            value={name}
            onChange={(e) => setName(e.target.value)}
            inputProps={{
              minLength: 3,
              maxLength: 30,
              pattern: "[A-Za-z0-9_]+",
            }}
          />
        )}
        <TextField
          required
          id="email"
          type="email"
          label="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          required
          id="password"
          label="Password"
          type={visible ? "text" : "password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          inputProps={{ minLength: 8, maxLength: 72 }}
          slotProps={{
            input: {
              endAdornment: (
                <IconButton
                  aria-label="Show or hide password"
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <VisibilityOff /> : <Visibility />}
                </IconButton>
              ),
            },
          }}
        />
        {signup && (
          <TextField
            required
            id="confirm-password"
            label="Confirm password"
            type={visible ? "text" : "password"}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        )}
        <Button
          type="submit"
          variant="contained"
          disabled={mutation.isPending}
          size="large"
        >
          {mutation.isPending
            ? "Please wait..."
            : signup
              ? "Sign up"
              : "Sign in"}
        </Button>
      </form>
      <p>
        {signup ? "Already a member?" : "New to SocialLoop?"}{" "}
        <Link to={signup ? "/login" : "/signup"}>
          {signup ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </Paper>
  );
}
