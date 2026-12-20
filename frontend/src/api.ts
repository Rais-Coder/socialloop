import axios from "axios";
export type User = { id: string; username: string; email: string };
export type Like = { userId: string; username: string; createdAt: string };
export type Comment = Like & { _id: string; text: string };
export type Post = {
  _id: string;
  authorId: string;
  username: string;
  text: string;
  imageUrl?: string;
  likes: Like[];
  likesCount: number;
  commentsCount: number;
  createdAt: string;
};
export type Feed = { items: Post[]; nextCursor: string | null };
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api/v1",
  timeout: 60000,
});
api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem("socialloop.token");
  if (token) config.headers.Authorization = "Bearer " + token;
  return config;
});
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status === 401 &&
      error.config?.headers?.Authorization
    ) {
      sessionStorage.removeItem("socialloop.token");
      window.dispatchEvent(new Event("socialloop:expired"));
    }
    return Promise.reject(error);
  },
);
export function message(error: unknown) {
  return axios.isAxiosError(error)
    ? error.response?.data?.message || "Unable to connect. Please try again."
    : "Something went wrong";
}
