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
| Public hosted two-user acceptance | PASS | Final production functional suite 36/36; separate infrastructure and edge findings documented below |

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


## Pre-release hosted production acceptance ? December 20, 2026

- Production frontend: https://socialloop-demo.vercel.app
- Production backend: https://socialloop-api.onrender.com
- API: https://socialloop-api.onrender.com/api/v1
- Health: https://socialloop-api.onrender.com/health
- GitHub: https://github.com/Rais-Coder/socialloop (private; anonymous HTTP 404)

The final hosted browser scenario passed all 36 functional checks in 54.4 seconds (56.7 seconds overall). A separate hosted CORS browser test passed in 545 ms and verified that an unapproved browser origin could not read the API. The exact per-requirement results are in REQUIREMENTS_MATRIX.md.

The scenario observed 96 actual requests to the deployed backend and no unexpected API origins. Zero unexpected page errors, console errors, HTTP failures or failed network requests were recorded. Five frontend assets and 96 API response bodies were checked against configured credential values and secret-bearing patterns; zero matches were found.

The first hosted attempt stalled after account setup because the initial authenticated action occurred before identity restoration. It was stopped and its two exact synthetic accounts were removed (zero posts/images created). A separate deployed-version characterization delayed the real identity request while a valid session token was present and reproduced the incorrect login redirect. That characterization removed its single generated user and created no posts. The final functional run explicitly waited for identity restoration. A local fix now shows a restoration status until the identity request settles, and its regression test passed. This fix is not yet deployed.

Final successful hosted run cleanup: two generated users, three posts and two Cloudinary images removed; exact account/post absence and cloud image deletion verified. Atlas still contains exactly posts and users.

### Production performance

These are observed single-run durations on December 20, in milliseconds. The initial health calls were not confirmed cold starts; subsequent immediate health calls were warm observations. No confirmed cold start was observed, so cold-start latency is SKIP.

| Measurement | Observed |
|---|---:|
| Initial observed health (first probe) | 177 ms |
| Immediate warm health (first probe) | 78 ms |
| Initial observed health (repeat probe) | 138 ms |
| Immediate warm health (repeat probe) | 74 ms |
| Anonymous API feed (repeat probe) | 136 ms |
| Frontend initial HTML request (repeat probe) | 40 ms |
| Browser DOMContentLoaded | 158 ms |
| Browser feed ready | 394 ms |
| Text post submission to response | 249 ms |
| Image-only submission/upload to response | 1,498 ms |
| Combined post submission/upload to response | 965 ms |
| Like submission to response | 260 ms |
| Unlike submission to response | 170 ms |
| Optimistic like UI before releasing request | 60 ms |
| Like request release to real response | 147 ms |
| Optimistic comment UI before releasing request | 91 ms |
| Comment request release to real response | 142 ms |

Render free-tier cold starts may be longer than the observed warm requests. The comment measurement begins after releasing the deliberately held real request; it excludes the artificial hold. The pagination browser check forwarded a real API request with a one-item limit for the unique synthetic author, and traversed three pages without omissions or duplicates.

### Local regressions after production findings

Backend 15/15 tests passed. Frontend 10/10 tests passed, including a delayed-session restoration regression. Isolated browser 2/2 tests passed: the two-user flow and a built-frontend regression under the proposed Vercel security headers. Both production builds, ESLint and full npm audits passed with zero vulnerabilities.

The proposed Vercel security headers address the observed absent frontend CSP, frame protection, nosniff and explicit referrer policy. They passed a local production-build regression but remain unverified on the public deployment until approved redeployment.

Pre-release functional checks: 36 PASS. Pre-release supplementary checks: 8 PASS, 2 FAIL (fixes were awaiting redeployment at that time), 1 SKIP (confirmed cold start), 1 BLOCKED (public GitHub). Pre-release total: 48, with 44 PASS, 2 FAIL, 1 SKIP and 1 BLOCKED. The final release rerun below supersedes these counts. The separate successful CORS and defect-characterization Playwright scenarios support these supplementary results.


## Final released production verification ? December 20, 2026

The intended source release is 7fb21c2af82ccda8448d8021a960bb67f7db8d45, verified by git ls-remote origin refs/heads/main and the local origin/main ref. The session and header fix commit 7c81cbdd86b9196ae073936b2870caa3a445a4448 is included. A local production build using the deployed API URL produced five assets that exactly matched the SHA-256 digests of the assets referenced by the deployed Vercel HTML. The entry asset is assets/index-Dc5O8gko.js with SHA-256 adee21cb894e9160ca6ebadc940649c42459b59d6fe66204435ba52463f6fe44. All four headers in vercel.json matched the public response values exactly. The public backend endpoint does not expose its internal Render Git commit metadata; backend functionality and security headers were verified directly.

All three hosted Playwright scenarios passed: 36 functional checks (59.1 seconds), unauthorized-origin CORS check (242 ms), and the delayed-session release verification (2.8 seconds); total runner 1.1 minutes. During the delayed identity request, guest interaction controls were hidden; restoration then enabled the composer without a login redirect. CSP did not prevent application styling, authentication, real API requests, image previews or persistent Cloudinary image delivery.

The final run observed 97 application API requests, zero unexpected API origins, and zero unexpected page errors, console errors, HTTP failures or failed requests. Five frontend assets and 96 readable API response bodies were checked for configured credentials and secret-bearing patterns; zero matches. Both full dependency audits again found zero vulnerabilities.

Cleanup: the functional scenario removed exactly two generated users, three posts and two Cloudinary images. The session-restoration scenario removed its one generated user and created zero posts. A separate Atlas read-only check verified zero matching synthetic users and posts across these two exact runs, selected database socialloop, and exactly posts and users collections.

### Final release performance measurements

| Measurement | Observed |
|---|---:|
| Initial observed health request | 168 ms |
| Immediate warm health request | 84 ms |
| Anonymous API feed | 136 ms |
| Frontend HTML request | 523 ms |
| Browser DOMContentLoaded | 350 ms |
| Browser feed ready | 624 ms |
| Text-only post submission to response | 268 ms |
| Image-only post submission/upload to response | 1,535 ms |
| Combined post submission/upload to response | 1,253 ms |
| Like response | 251 ms |
| Unlike response | 190 ms |
| Optimistic like UI before request release | 52 ms |
| Like release to response | 142 ms |
| Optimistic comment UI before request release | 67 ms |
| Comment release to response | 145 ms |

The initial request was not a confirmed cold start. No confirmed cold sample was observed (SKIP). Warm and single-run observed measurements are not guarantees of future performance.

Final total: 49 recorded checks, 47 PASS, 0 FAIL, 1 SKIP, 1 BLOCKED. The blocked item is anonymous GitHub accessibility (private repository; HTTP 404).


## Public submission gate ? December 20, 2026

The owner made GitHub public and pushed the final release-verification documentation commit. Anonymous GitHub HTML and API metadata returned HTTP 200, visibility public, default branch main. Remote main and the local tracking ref matched fe8e4d569742f159615dc126189bb6f563aac8aa, all eight intended commits were returned by the public commits API, and publicly listed branches/tags were main only and no tags. The public README and both frontend/backend source files returned HTTP 200. The seven original private reference files and three checked environment paths returned HTTP 404. Public tree (84 entries) and reachable history (66 unique paths) contained no forbidden paths. Gitleaks scanned the eight reachable public commits and found no leaks.

Current production health 202 ms initial observed, 76 ms immediate warm, anonymous API feed 151 ms, frontend HTML 282 ms; all HTTP 200 over HTTPS. Actual browser anonymous feed rendered with zero errors, failed requests or unexpected origins. Unapproved-origin browser CORS test passed (315 ms). All five frontend production artifacts still match the intended build by SHA-256; all four deployed frontend security headers match exactly. Five hosted assets were scanned again with zero configured credential findings. Previous 36 hosted functional checks and release session-restoration verification apply to the identical deployed assets. No synthetic data was created during this gate and no confirmed cold start was observed.

Updated release checklist: 48 PASS, 0 FAIL, 1 SKIP, 0 BLOCKED (49 checks). All 22 project requirements PASS. The official four-page PDF and form link were reviewed. The anonymous Google Form redirects to Google sign-in; exact required form questions remain BLOCKED separately from technical release verification. No form was completed or submitted.
