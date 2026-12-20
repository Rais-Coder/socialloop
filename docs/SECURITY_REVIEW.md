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

Bearer tokens stored in sessionStorage remain accessible to JavaScript. Logout removes the token locally, while existing issued tokens expire naturally. Image signatures identify supported formats. Real Cloudinary authentication, upload, HTTPS delivery and removal passed. The real Atlas application user has readWrite permission on socialloop; combined browser acceptance verified exact record and image cleanup. Public deployment integration has passed hosted verification. The bounded embedded arrays are appropriate for internship-scale use. Production image storage requires Cloudinary and the hosted database requires Atlas.

## Gitleaks evidence

Working directory scan: PASS, no leaks found. Staged changes scan: PASS, no leaks found. Committed history scan of the initial application commit: PASS, no leaks found. All seven reference filenames and ignored secret/local-storage paths were checked with git check-ignore.


## Pre-release findings (historical)

The Render API returned HTTPS and Helmet headers: X-Content-Type-Options nosniff, X-Frame-Options SAMEORIGIN, Strict-Transport-Security, Content-Security-Policy and Referrer-Policy no-referrer. The allowed preflight returned HTTP 204 with the intended frontend origin and authorization/content-type allowed. Requests/preflights carrying an unrelated origin returned the configured Vercel origin rather than the unrelated origin; the separate Chromium cross-origin probe confirmed access was blocked by the browser.

The deployed frontend responded over HTTPS with HSTS. CSP, clickjacking protection, nosniff and an explicit referrer policy were absent from the observed Vercel response. Local vercel.json now defines these headers, including a CSP allowing the deployed Render API and HTTPS/blob/data images used by the application. A local production-build regression passed. Deployment verification was outstanding in that pre-release run; the final release verification below confirms the headers are now deployed.

The hosted browser confirmed 96 actual API requests used the Render API origin, with no unexpected origin, page error, unexpected console error, failed request or HTTP failure. Five frontend assets and 96 observed API response bodies were scanned for configured credential values and secret-bearing patterns with no matches. Authentication and unauthorized mutation tests passed. Delayed session restoration could temporarily expose guest controls to an authenticated user; the local restoration gate and regression test address that behavior.

The interrupted hosted test accounts, final successful smoke accounts/posts and Cloudinary images, and independent session-race characterization account were all cleaned up by exact generated identity. No unrelated data was deleted, and Atlas still has exactly posts and users.


## Final release security verification

The actual Vercel response now returns all four intended security headers exactly matching vercel.json: Content-Security-Policy, X-Frame-Options DENY, X-Content-Type-Options nosniff and Referrer-Policy strict-origin-when-cross-origin. HSTS is present. All five referenced deployed frontend assets matched the local intended build byte-for-byte. CSP allowed the actual Render API, HTTPS Cloudinary images, image previews and Material UI styling during full hosted acceptance. No unexpected browser or network errors were recorded.

The delayed real /auth/me browser check verified that a stored authenticated session now shows a restoration state before enabling controls, resolves to the authenticated composer, and does not redirect to login. Backend CORS headers and actual unauthorized-origin browser behavior passed.

Five assets and 96 readable API responses were checked without printing credentials; there were zero matches. Both dependency audits found zero vulnerabilities. The working publishable files, staged changes and reachable history were scanned with Gitleaks; the intentionally configured ignored .env is excluded from the working publishable-file scan. No private references, .env files or local uploads are tracked. The two earlier production security/UX findings are resolved in the deployed release.


## Public repository gate

Anonymous GitHub metadata confirms public visibility and main resolves to fe8e4d569742f159615dc126189bb6f563aac8aa. The public repository exposes one branch, no tags and eight commits; the local reachable history matches those public commit IDs. The public tree and all historical tracked paths were checked for private material. GitHub raw URLs returned HTTP 404 for the seven assignment references and three tested environment-file paths. Gitleaks scanned all eight public commits and found no leaks; the working publishable-file scan also found none. The public README and application code are accessible.

Five current deployed assets were re-scanned for configured credential values with zero findings. All four deployed security headers still match the release; actual anonymous browser rendering and the unauthorized-origin CORS browser test passed. This final gate made no production mutations.
