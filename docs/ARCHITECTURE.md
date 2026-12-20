# Architecture

## System

React Router renders feed, detail, explore, profile and authentication pages. TanStack Query caches feed pages and individual posts. Axios transports requests. Express enforces authentication, input validation, security middleware and rate limits. Mongoose models define exactly two application collections. Cloudinary persists production images. The local development adapter writes only to an ignored workspace upload directory.

## Database

| Collection or embedded record | Fields |
|---|---|
| users | _id, username, normalizedUsername, email, passwordHash, createdAt, updatedAt |
| posts | _id, authorId, username, text, imageUrl, imagePublicId, likes, comments, likesCount, commentsCount, createdAt, updatedAt |
| posts.likes | userId, username, createdAt |
| posts.comments | _id, userId, username, text, createdAt |

Email and normalized username have unique indexes. Feed indexes use createdAt and _id, with author and count indexes for filtered feed access. Cursor pagination is stable for unchanged datasets. Popularity sort can shift between pages as engagement changes.

Atomic conditional updates push a like only if the user ID is absent and the cap is not reached. Unlike uses the reverse condition. Comments and their counters update in one MongoDB operation. A 5,000-record cap per engagement array and bounded text help keep documents under MongoDB's size limit.

Frontend optimistic mutations update cached feed and detail records, reconcile with server data and restore snapshots on errors. Comments retain the input text if a request fails.
