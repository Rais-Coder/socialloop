# API documentation

All endpoints except health use /api/v1.

| Method | Path | Authentication |
|---|---|---|
| GET | /health (no prefix) | Public |
| POST | /auth/register | Public |
| POST | /auth/login | Public |
| GET | /auth/me | Bearer |
| POST | /auth/logout | Bearer |
| GET | /posts | Public |
| GET | /posts/:id | Public |
| GET | /posts/:id/comments | Public |
| GET | /posts/:id/likes | Public |
| POST | /posts | Bearer |
| PUT / DELETE | /posts/:id/like | Bearer |
| POST | /posts/:id/comments | Bearer |
| GET | /users/me/posts | Bearer |

Registration accepts username, email and password. Login accepts email and password. Post creation accepts multipart text and image. Comments accept JSON text. Feed accepts limit, cursor, q and sort (newest, liked, commented).
| GET | /users/me/stats | Bearer |
