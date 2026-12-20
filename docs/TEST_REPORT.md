# Test report

Executed on December 20, 2026 using Node.js 22 on Windows.

| Suite/check | Result | Evidence |
|---|---|---|
| Backend Vitest + Supertest + isolated MongoDB | PASS | 15 tests passed |
| Frontend Vitest + React Testing Library | PASS | 9 tests passed |
| Playwright Chromium | PASS | 1 two-user scenario passed; 29.2 seconds |
| Backend TypeScript production build | PASS | tsc exit 0 |
| Frontend TypeScript and Vite production build | PASS | tsc --noEmit and vite build exit 0 |
| ESLint backend, frontend and tests | PASS | exit 0 |
| Backend and frontend npm audit | PASS | 0 vulnerabilities each |
| Credential-free local launcher | PASS | health, signup, real local PNG upload, delivery and public retrieval |
| Real Cloudinary authentication, upload, delivery, cleanup | PASS | Authenticated ping 813 ms (final run), HTTPS HTTP 200; verified diagnostic removal |
| Atlas connectivity | FAIL | DNS SRV/TXT ENOTFOUND; configured hostname appears to contain a placeholder; final connection attempt failed after 32 ms |
| Combined Atlas/Cloudinary two-user acceptance | BLOCKED | corrected Atlas URI required |
| Public hosted two-user acceptance | BLOCKED | deployment pending |

Backend tests use MongoDB Memory Server and verify listCollections contains only posts and users. Tests cover health, authentication, duplicates, invalid credentials, protected routes, post types, image limits, search, cursor pagination, popularity, concurrent likes, counts, comments, profile data and invalid IDs.

Frontend tests cover theme toggling, signup validation, feed rendering, empty/error states, guest restrictions, optimistic like and comment rollback, image preview/removal, invalid composer and logout.

The Playwright scenario registers two separate users, creates three post types, checks image rendering and guest access, likes and comments, refreshes to verify persistence and usernames, checks unsupported cross-user deletion, and checks horizontal overflow at 390, 768, 1024 and 1440 pixels. Actual synthetic screenshots are under docs/screenshots.

The browser test uses an injected image adapter. The additional local startup smoke test uses actual local files. Separate real Cloudinary diagnostics verify hosted image storage.

Initial failures included a missing matching Chromium binary, accessibility test selectors, and timeout while downloading a new MongoDB binary. The final suites passed after installing Chromium, fixing labels and selectors, reusing a verified MongoDB executable, and providing an appropriate full-scenario browser timeout.


Local persistence smoke: the previously created post and actual uploaded file remained accessible after restarting the local database/API. The optional seed script successfully created two fictional users, three post types, one like and one comment.

Gitleaks working tree, staged changes and initial committed history: PASS (no leaks).

## December 20 configured-service verification

- Isolated backend: 15 tests passed, isolated React: 9 passed, isolated Playwright: 1 passed (27.0 seconds).
- Direct Cloudinary diagnostic: authentication, HTTPS upload and retrieval, and deletion verification passed.
- Separate real Cloudinary browser scenario with explicitly isolated MongoDB: 1 passed (46.0 seconds). Two independent users registered and logged in, all three post types were created, both image assets were verified using Cloudinary authenticated resource lookup and HTTPS delivery, engagement and usernames persisted, guest access and unauthorized actions were checked, and all four viewport widths passed. The two generated accounts, three posts and both Cloudinary images were removed and absence verified.
- Combined Atlas/Cloudinary browser scenario: BLOCKED because the Atlas hostname does not resolve. No Atlas smoke records were created.
- Both TypeScript production builds and ESLint passed; both full dependency audits found zero vulnerabilities.

Final service preflight: Atlas FAIL after 32 ms (successful connection/ping latency unavailable); Cloudinary authenticated ping PASS in 813 ms, HTTPS HTTP 200 and verified diagnostic removal PASS.
