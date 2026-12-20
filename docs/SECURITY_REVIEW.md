# Security review

## Implemented controls

- bcrypt password hashing with cost 12, unique normalized usernames and emails, and password hashes omitted from user responses.
- JWT HS256 with a secret at least 32 characters long and two-hour expiry; protected routes derive identity from the verified token.
- Browser sessionStorage is cleared on logout or unauthorized authenticated responses.
- Zod input validation, explicitly bounded query/input lengths, escaped regex searches, ObjectId validation and controlled error responses.
- Helmet, explicit CORS origin, JSON request limit, authentication and upload rate limits.
- Multer memory upload limits and JPEG/PNG/WebP signature checks. Cloudinary generated public IDs and cleanup after failed creation.
- Atomic conditional likes/unlikes and comment updates. Unauthorized modification endpoints are unavailable.
- React text escaping, no raw user-controlled HTML, isolated synthetic test data.
- Reference files, environment secrets, local database, local uploaded images and caches are excluded from Git.

## Dependencies

Production and development npm audits returned zero vulnerabilities in both packages after updating Mongoose, Zod, Vitest and MongoDB Memory Server.

## Residual limitations

Bearer tokens stored in sessionStorage remain accessible to JavaScript. Logout removes the token locally, while existing issued tokens expire naturally. Image signatures identify supported formats. Real Cloudinary authentication, upload, HTTPS delivery and removal passed. The real Atlas application user has readWrite permission on socialloop; combined browser acceptance verified exact record and image cleanup. Public deployment integration still needs verification. The bounded embedded arrays are appropriate for internship-scale use. Production image storage requires Cloudinary and the hosted database requires Atlas.

## Gitleaks evidence

Working directory scan: PASS, no leaks found. Staged changes scan: PASS, no leaks found. Committed history scan of the initial application commit: PASS, no leaks found. All seven reference filenames and ignored secret/local-storage paths were checked with git check-ignore.
