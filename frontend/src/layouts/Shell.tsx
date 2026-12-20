import {
  Routes,
  Route,
  Link,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { Button, IconButton, Paper, Alert, Fab } from "@mui/material";
import {
  HomeRounded,
  SearchRounded,
  PersonRounded,
  AddRounded,
  DarkModeRounded,
  LightModeRounded,
} from "@mui/icons-material";
import { useAuth } from "../context/auth";
import { Brand } from "../components/Brand";
import { UserAvatar } from "../components/UserAvatar";
import { FeedPage } from "../pages/FeedPage";
import { Detail } from "../pages/PostDetail";
import { AuthPage } from "../pages/AuthPage";
export function Shell({ toggle, dark }: { toggle: () => void; dark: boolean }) {
  const { user } = useAuth(),
    location = useLocation(),
    navigate = useNavigate();
  const links = [
    { to: "/", label: "Feed", icon: <HomeRounded /> },
    { to: "/explore", label: "Explore", icon: <SearchRounded /> },
    { to: "/profile", label: "Profile", icon: <PersonRounded /> },
  ];
  function create() {
    navigate("/");
    setTimeout(
      () =>
        document
          .getElementById("composer")
          ?.scrollIntoView({ behavior: "smooth" }),
      100,
    );
  }
  return (
    <>
      <header>
        <Brand />
        <div className="header-actions">
          <IconButton aria-label="Toggle theme" onClick={toggle}>
            {dark ? <LightModeRounded /> : <DarkModeRounded />}
          </IconButton>
          {user ? (
            <Link to="/profile">
              <UserAvatar name={user.username} />
            </Link>
          ) : (
            <Button component={Link} to="/login" variant="outlined">
              Sign in
            </Button>
          )}
        </div>
      </header>
      <div className="layout">
        <aside>
          <nav>
            {links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={location.pathname === link.to ? "active" : ""}
              >
                {link.icon}
                {link.label}
              </Link>
            ))}
          </nav>
          <Button
            fullWidth
            variant="contained"
            startIcon={<AddRounded />}
            onClick={create}
          >
            Create post
          </Button>
        </aside>
        <main>
          <Routes>
            <Route path="/" element={<FeedPage />} />
            <Route path="/explore" element={<FeedPage explore />} />
            <Route path="/profile" element={<FeedPage profile />} />
            <Route path="/post/:id" element={<Detail />} />
            <Route path="/login" element={<AuthPage key="login" />} />
            <Route path="/signup" element={<AuthPage key="signup" signup />} />
            <Route
              path="*"
              element={
                <Alert severity="info">
                  Page not found. <Link to="/">Return to feed</Link>
                </Alert>
              }
            />
          </Routes>
        </main>
        <section className="right-panel">
          <Paper variant="outlined" className="card">
            <h2>Welcome to SocialLoop</h2>
            <p className="muted">
              Share something meaningful, discover new perspectives and join
              conversations.
            </p>
            {!user && (
              <Button component={Link} to="/signup" variant="outlined">
                Join the community
              </Button>
            )}
          </Paper>
        </section>
      </div>
      <div className="mobile-create">
        <Fab color="primary" aria-label="Create a post" onClick={create}>
          <AddRounded />
        </Fab>
      </div>
      <nav className="mobile-nav">
        {links.map((link) => (
          <Link
            key={link.to}
            to={link.to}
            className={location.pathname === link.to ? "active" : ""}
          >
            {link.icon}
            <span>{link.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
