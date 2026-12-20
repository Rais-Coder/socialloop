import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  ThemeProvider,
  createTheme,
  CssBaseline,
  Stack,
  CircularProgress,
} from "@mui/material";
import { api, type User } from "./api";
import { Auth } from "./context/auth";
import { Shell } from "./layouts/Shell";
import "./style.css";
const client = new QueryClient();
export function App() {
  const [dark, setDark] = useState(
      () => localStorage.getItem("socialloop.theme") !== "light",
    ),
    [user, setUser] = useState<User | null>(null),
    [restoring, setRestoring] = useState(() =>
      Boolean(sessionStorage.getItem("socialloop.token")),
    );
  useEffect(() => {
    let active = true;
    const expire = () => {
      setUser(null);
      setRestoring(false);
    };
    window.addEventListener("socialloop:expired", expire);
    if (sessionStorage.getItem("socialloop.token")) {
      api
        .get<User>("/auth/me")
        .then((r) => {
          if (active) setUser(r.data);
        })
        .catch(() => {
          if (active) {
            sessionStorage.removeItem("socialloop.token");
            setUser(null);
          }
        })
        .finally(() => {
          if (active) setRestoring(false);
        });
    } else setRestoring(false);
    return () => {
      active = false;
      window.removeEventListener("socialloop:expired", expire);
    };
  }, []);
  const theme = createTheme({
    palette: {
      mode: dark ? "dark" : "light",
      primary: { main: "#2583FF" },
      secondary: { main: "#8B5CF6" },
      background: {
        default: dark ? "#0D111C" : "#f4f6fa",
        paper: dark ? "#171C2C" : "#ffffff",
      },
      text: {
        primary: dark ? "#F1F5F9" : "#172339",
        secondary: dark ? "#94A3B8" : "#53637a",
      },
      divider: dark ? "#293244" : "#dce2eb",
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            "--muted": dark ? "#94A3B8" : "#53637a",
            "--nav-bg": dark ? "#171C2C" : "#ffffff",
            "--nav-text": dark ? "#c4cddd" : "#172339",
            "--nav-border": dark ? "#293244" : "#dce2eb",
          },
        },
      },
    },
    shape: { borderRadius: 14 },
    typography: {
      fontFamily: "Inter, system-ui, sans-serif",
      button: { textTransform: "none", fontWeight: 650 },
    },
  });
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Auth.Provider value={{ user, setUser }}>
        {restoring ? (
          <Stack
            role="status"
            aria-busy="true"
            spacing={2}
            sx={{
              minHeight: "100vh",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <CircularProgress size={28} />
            <span>Restoring session...</span>
          </Stack>
        ) : (
          <Shell
            dark={dark}
            toggle={() => {
              localStorage.setItem("socialloop.theme", dark ? "light" : "dark");
              setDark(!dark);
            }}
          />
        )}
      </Auth.Provider>
    </ThemeProvider>
  );
}
const root = document.getElementById("root");
if (root)
  createRoot(root).render(
    <React.StrictMode>
      <QueryClientProvider client={client}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </React.StrictMode>,
  );
