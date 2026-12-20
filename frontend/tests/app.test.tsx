// @vitest-environment jsdom
import React from "react";
import { afterEach, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App } from "../src/main";
import { api } from "../src/api";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sessionStorage.clear();
  localStorage.clear();
});
function mount(path = "/") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
it("renders public empty feed and theme toggle", async () => {
  vi.spyOn(api, "get").mockResolvedValue({
    data: { items: [], nextCursor: null },
  });
  mount();
  await screen.findByText("No posts yet");
  fireEvent.click(screen.getByLabelText("Toggle theme"));
  expect(localStorage.getItem("socialloop.theme")).toBe("light");
});
it("renders signup fields and rejects mismatched passwords", async () => {
  mount("/signup");
  fireEvent.change(screen.getByLabelText(/Username/), {
    target: { value: "alice" },
  });
  fireEvent.change(screen.getByLabelText(/Email/), {
    target: { value: "alice@example.test" },
  });
  fireEvent.change(screen.getByLabelText(/^Password/), {
    target: { value: "Password123!" },
  });
  fireEvent.change(screen.getByLabelText(/Confirm password/), {
    target: { value: "Different123!" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign up" }));
  await screen.findByText("Passwords do not match");
});
it("renders real feed data and restricts guest likes", async () => {
  vi.spyOn(api, "get").mockResolvedValue({
    data: {
      items: [
        {
          _id: "1",
          username: "alice",
          authorId: "a",
          text: "Hello community",
          likes: [],
          likesCount: 0,
          commentsCount: 0,
          createdAt: new Date().toISOString(),
        },
      ],
      nextCursor: null,
    },
  });
  mount();
  await screen.findByText("Hello community");
  fireEvent.click(screen.getByLabelText("Like post"));
  await screen.findByText("Welcome back");
});
it("shows feed failure and retry", async () => {
  vi.spyOn(api, "get").mockRejectedValue(new Error("network"));
  mount();
  await screen.findByText("Something went wrong");
  expect(screen.getByRole("button", { name: "Retry" })).toBeTruthy();
});
it("guest post submission navigates to login", async () => {
  vi.spyOn(api, "get").mockResolvedValue({
    data: { items: [], nextCursor: null },
  });
  mount();
  fireEvent.click(screen.getByRole("button", { name: "Post", exact: true }));
  await waitFor(() => expect(screen.getByText("Welcome back")).toBeTruthy());
});

it("optimistic like rolls back a failed mutation", async () => {
  sessionStorage.setItem("socialloop.token", "synthetic");
  const post = {
    _id: "1",
    username: "alice",
    authorId: "a",
    text: "Hello community",
    likes: [],
    likesCount: 0,
    commentsCount: 0,
    createdAt: new Date().toISOString(),
  };
  vi.spyOn(api, "get").mockImplementation(async (url) => ({
    data:
      url === "/auth/me"
        ? { id: "b", username: "bob", email: "bob@example.test" }
        : { items: [post], nextCursor: null },
  }));
  let rejectRequest: (reason: Error) => void = () => {};
  vi.spyOn(api, "put").mockImplementation(
    () =>
      new Promise((_resolve, reject) => {
        rejectRequest = reject;
      }),
  );
  mount();
  await screen.findByText("Hello community");
  await waitFor(() =>
    expect(screen.getByLabelText("Toggle theme")).toBeTruthy(),
  );
  await waitFor(() =>
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull(),
  );
  fireEvent.click(screen.getByLabelText("Like post"));
  await screen.findByText("1 Like");
  rejectRequest(new Error("Network failure"));
  await screen.findByText("0 Likes");
  await screen.findByText("Something went wrong");
});
it("authenticated composer validates empty posts and supports image preview removal", async () => {
  sessionStorage.setItem("socialloop.token", "synthetic");
  vi.spyOn(api, "get").mockImplementation(async (url) => ({
    data:
      url === "/auth/me"
        ? { id: "b", username: "bob", email: "bob@example.test" }
        : { items: [], nextCursor: null },
  }));
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL() {
        return "blob:preview";
      }
      static revokeObjectURL() {}
    },
  );
  const { container } = mount();
  await waitFor(() =>
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Post", exact: true }));
  await screen.findByText("Add text or an image");
  fireEvent.change(container.querySelector("input[type=file]")!, {
    target: {
      files: [new File(["image"], "sample.png", { type: "image/png" })],
    },
  });
  await screen.findByAltText("Selected image");
  fireEvent.click(screen.getByLabelText("Remove image"));
  await waitFor(() =>
    expect(screen.queryByAltText("Selected image")).toBeNull(),
  );
});
it("optimistic comment failure restores count and retains text", async () => {
  sessionStorage.setItem("socialloop.token", "synthetic");
  const post = {
    _id: "1",
    username: "alice",
    authorId: "a",
    text: "Hello community",
    likes: [],
    likesCount: 0,
    commentsCount: 0,
    createdAt: new Date().toISOString(),
  };
  vi.spyOn(api, "get").mockImplementation(async (url) => ({
    data:
      url === "/auth/me"
        ? { id: "b", username: "bob", email: "bob@example.test" }
        : url.endsWith("/comments")
          ? { items: [], total: 0 }
          : post,
  }));
  let rejectRequest: (reason: Error) => void = () => {};
  vi.spyOn(api, "post").mockImplementation(
    () =>
      new Promise((_resolve, reject) => {
        rejectRequest = reject;
      }),
  );
  mount("/post/1");
  await screen.findByText("Be the first to comment.");
  await waitFor(() =>
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull(),
  );
  fireEvent.change(screen.getByLabelText("Write a comment"), {
    target: { value: "Nice post" },
  });
  fireEvent.click(screen.getByLabelText("Send comment"));
  await screen.findByText("Sending...");
  await screen.findByText("1 Comment");
  rejectRequest(new Error("Network failure"));
  await screen.findByText("0 Comments");
  expect(
    (screen.getByLabelText("Write a comment") as HTMLInputElement).value,
  ).toBe("Nice post");
});
it("logs out and clears the session", async () => {
  sessionStorage.setItem("socialloop.token", "synthetic");
  vi.spyOn(api, "get").mockImplementation(async (url) => ({
    data:
      url === "/auth/me"
        ? { id: "b", username: "bob", email: "bob@example.test" }
        : url.endsWith("stats")
          ? { posts: 0, likes: 0, comments: 0 }
          : { items: [], nextCursor: null },
  }));
  vi.spyOn(api, "post").mockResolvedValue({ data: null });
  mount("/profile");
  await screen.findByText("bob@example.test");
  fireEvent.click(screen.getByRole("button", { name: "Logout" }));
  await screen.findByText("No posts yet");
  expect(sessionStorage.getItem("socialloop.token")).toBeNull();
});

it("waits for session restoration before enabling authenticated interactions", async () => {
  sessionStorage.setItem("socialloop.token", "synthetic");
  let restore: (value: unknown) => void = () => {};
  vi.spyOn(api, "get").mockImplementation((url) =>
    url === "/auth/me"
      ? new Promise((resolve) => {
          restore = resolve;
        })
      : Promise.resolve({ data: { items: [], nextCursor: null } }),
  );
  mount();
  await screen.findByText("Restoring session...");
  expect(
    screen.queryByRole("button", { name: "Post", exact: true }),
  ).toBeNull();
  expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
  restore({
    data: { id: "restored", username: "alice", email: "alice@example.test" },
  });
  await screen.findByRole("button", { name: "Post", exact: true });
  expect(screen.queryByText("Restoring session...")).toBeNull();
});
