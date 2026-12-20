# Final acceptance report

## Local status

PASS for the core assignment application: the full backend and frontend compile, lint and run locally. The isolated API test suite (15), React test suite (9) and two-user Playwright scenario (1) passed. MongoDB collection names were verified as posts and users. The browser scenario verified persistence, guest access and four requested viewport widths. Local file uploads and retrieval were also verified.

The seven private reference files and environment files are excluded from Git. Both dependency audits report zero vulnerabilities.

## Deployment status

BLOCKED for final submission. Vercel and Render are deployed, and hosted functional acceptance passed. The private GitHub repository requires publication approval; the local fixes for session restoration and frontend headers require redeployment and re-verification.

## Limitations

Session tokens use sessionStorage with two-hour expiry. Embedded engagements are bounded. Popularity pagination shifts when counts change. Local runtime supports an isolated development database or the configured verified Atlas and Cloudinary services.

Initial validated application commit: 6331687. Working directory, staged changes and committed history scans returned no leaks. Local startup and persistence after a server restart were verified. The local synthetic seed also ran successfully.

## Configured service follow-up

Actual Atlas connection passed (1,146 ms, ping 78 ms), verified socialloop database and exactly posts/users collections with readWrite permission. Cloudinary authenticated ping (812 ms), HTTPS upload delivery (HTTP 200) and diagnostic cleanup passed. Separate real Cloudinary browser acceptance with isolated MongoDB and combined real Atlas/Cloudinary browser acceptance both passed. Synthetic accounts, posts and cloud images were removed and absence verified.

Normal local frontend and backend are running with the verified Atlas/Cloudinary configuration. Health, frontend and proxied public feed returned HTTP 200. The remaining blockers are GitHub publication approval and approved redeployment/re-verification of the two local fixes.

## Final expanded acceptance

Latest cloud preflight: Atlas PASS (569 ms connection, 81 ms ping); readWrite role and exactly users/posts collections verified. Cloudinary PASS (794 ms authenticated ping, HTTP 200 image delivery and verified deletion). Backend 15/15, frontend 9/9, isolated browser 1/1 and expanded real Atlas/Cloudinary browser 1/1 passed. The latter verified all 16 requested assertions, including immediate optimistic UI before server writes, concurrent duplicate likes, search and pagination. Exact generated accounts, posts and cloud images were removed. Two test-harness issues were corrected and interrupted test data was recovered by exact suffix.

The private GitHub repository is configured as local origin. Repository visibility and deployment of the local fixes remain pending approval.


## Hosted production acceptance

Production frontend https://socialloop-demo.vercel.app and backend https://socialloop-api.onrender.com are accessible via HTTPS. Health and anonymous feed returned HTTP 200. Actual browser acceptance against those URLs passed all 36 functional checks, plus the separate unapproved-origin browser test. All observed application API requests targeted the deployed Render backend.

The exact synthetic accounts, posts and Cloudinary images were removed; Atlas remains exactly posts and users. The initial stalled attempt and the separate session-restoration characterization also had exact-user cleanup verified. No unrelated production data was modified or removed.

The hosted functional checklist contains 36 PASS and zero failures. An additional infrastructure/security/edge checklist contains 8 PASS, 2 FAIL, 1 SKIP and 1 BLOCKED. Both failures have local fixes with passing regressions: initial session restoration can prematurely route to login, and frontend security headers are absent. They require approved redeployment and hosted re-verification. Cold-start timing was skipped because no confirmed cold start occurred. The public GitHub requirement remains blocked (anonymous HTTP 404; private repository).

Local regression after the fixes: backend 15 passed, frontend 10 passed, isolated browser 2 passed. Production builds, lint and npm audits passed. No credential matches were observed in five frontend assets or 96 API responses.

Submission status: hosted functional acceptance PASS; final submission BLOCKED until public repository visibility and approved redeployment/re-verification of the local fixes.
