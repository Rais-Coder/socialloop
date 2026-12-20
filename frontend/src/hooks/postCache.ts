import type { QueryClient } from "@tanstack/react-query";
import type { Post, Feed } from "../api";
export function updatePostCache(query: QueryClient, post: Post) {
  query.setQueryData(["post", post._id], post);
  query.setQueriesData<{ pages: Feed[]; pageParams: unknown[] }>(
    { queryKey: ["feed"] },
    (old) =>
      old
        ? {
            ...old,
            pages: old.pages.map((page) => ({
              ...page,
              items: page.items.map((item) =>
                item._id === post._id ? post : item,
              ),
            })),
          }
        : old,
  );
}
