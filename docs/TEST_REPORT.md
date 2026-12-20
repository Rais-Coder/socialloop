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
| Real Cloudinary authentication, upload, delivery, cleanup | PASS | Authenticated ping 812 ms (final run), HTTPS HTTP 200; verified diagnostic removal |
| Atlas connectivity | PASS | Connected 1,146 ms, ping 78 ms; socialloop database, readWrite role, posts and users |
| Combined Atlas/Cloudinary two-user acceptance | PASS | 1 browser scenario, 40.3 seconds; exact synthetic data and two Cloudinary images removed |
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
- Combined Atlas/Cloudinary browser scenario: PASS after correcting the URI. The two generated users registered and logged in through the UI, created three post types, verified both Cloudinary uploads and delivery, liked and commented, verified persisted usernames and counts in Atlas, checked guest access, rejected unauthorized actions, and passed four viewport checks. Cleanup verified absence of the exact generated users, posts and cloud images.
- Both TypeScript production builds and ESLint passed; both full dependency audits found zero vulnerabilities.

Initial Atlas preflight failed after 32 ms because the hostname was a placeholder. After the actual cluster URI was entered, its duplicate assignment prefix and database path were corrected in the ignored local .env. Final preflight: Atlas PASS, connect 1,146 ms, ping 78 ms, database socialloop and collections posts/users. Cloudinary authenticated ping PASS in 812 ms, HTTPS HTTP 200 and verified diagnostic removal PASS.

Normal entry-point verification: npm run dev using the corrected ignored backend/.env started successfully. Backend /health, frontend HTML and public Atlas feed through the frontend proxy all returned HTTP 200. The controlled real-service test passed in 40.3 seconds (46.0 seconds overall) and cleanup verified absence of the exact synthetic accounts, posts and Cloudinary images.

## Final acceptance rerun

- Atlas preflight: PASS; connection 569 ms, ping 81 ms, socialloop database, readWrite role, exactly posts and users.
- Cloudinary: PASS; authenticated ping 794 ms, real upload, HTTPS delivery HTTP 200, and verified diagnostic deletion.
- Backend: 15/15 passed. Frontend: 9/9 passed. Isolated Playwright: 1/1 passed (15.7 seconds).
- Production builds (TypeScript and Vite), ESLint and full dependency audits: PASS; zero vulnerabilities in both packages.
- Expanded real-service Playwright: 1/1 passed (31.8 seconds; 35.6 seconds overall). It verified signup/login, three post types, real HTTPS image retrieval, guest feed, cross-user engagement, optimistic likes/comments before network requests reached the server, DB counts still zero at that point, five concurrent duplicate likes leaving one embedded like, unlike and relike, refresh persistence, usernames and counts, search by unique author, three one-item cursor pages with no duplicates or omissions, browser search, unauthorized actions, four viewport widths, and exact collection names before and after cleanup.
- Initial test-harness failures involved a premature preview-clear assertion and a prematurely removed Playwright route. The first run cleaned its exact generated data. The interrupted second run was recovered using its exact suffix: two users, three posts and two images removed; zero matching users/posts remained. Both issues were corrected before the final passing run.
- Final smoke cleanup: exact generated accounts, posts and cloud images removed and absence verified.
