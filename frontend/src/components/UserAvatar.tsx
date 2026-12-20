import { Avatar } from "@mui/material";
export function UserAvatar({ name }: { name: string }) {
  return (
    <Avatar sx={{ bgcolor: "#344675", color: "#e0e9ff", fontWeight: 700 }}>
      {name.slice(0, 2).toUpperCase()}
    </Avatar>
  );
}
