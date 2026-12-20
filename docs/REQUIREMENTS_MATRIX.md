# Requirements matrix

Local evidence is distinguished from hosted acceptance. PASS means verified in the stated environment. BLOCKED means external configuration or approval is outstanding.

| # | Mandatory assignment requirement | Status | Verification evidence |
|---|---|---|---|
| 1 | Email/password signup | PASS | API registration and duplicate tests; browser registration |
| 2 | Login | PASS | Valid and invalid login tests; signup form tests |
| 3 | MongoDB user storage | PASS | Isolated MongoDB integration tests |
| 4 | Text-only posts | PASS | API and two-user browser tests |
| 5 | Image-only posts | PASS | API and browser tests with injected storage |
| 6 | Combined posts | PASS | API and browser tests with injected storage |
| 7 | Reject empty posts | PASS | API and authenticated composer tests |
| 8 | Public feed | PASS | Public API and guest UI tests |
| 9 | Author username | PASS | API and browser feed |
| 10 | Post content | PASS | API and browser assertions |
| 11 | Accurate likes/comments counts | PASS | API counter tests; real Atlas browser and direct stored count assertions |
| 12 | Authenticated likes | PASS | Concurrent duplicate-like and unlike checks in isolated API and real Atlas smoke |
| 13 | Authenticated comments | PASS | API comment/invalid/guest tests |
| 14 | Persist liker usernames | PASS | API and refreshed detail page |
| 15 | Persist commenter usernames | PASS | API and refreshed detail page |
| 16 | Immediate updates | PASS | Isolated optimistic rollback tests; real browser verifies pending state before API write and zero DB counts while requests are held |
| 17 | Exactly two MongoDB collections | PASS | listCollections returns posts and users |
| 18 | Separate frontend and backend | PASS | Separate directories and lockfiles |
| 19 | Public GitHub repository | PASS | Anonymous HTTPS 200; GitHub metadata visibility public; README and frontend/backend source HTTP 200 |
| 20 | Vercel frontend | PASS | Deployed Vercel frontend HTTP 200, hosted browser checks passed |
| 21 | Render backend | PASS | Deployed Render health HTTP 200, authenticated production API checks passed |
| 22 | MongoDB Atlas | PASS | Actual socialloop database connected, ping 81 ms, readWrite role verified, posts/users collections listed |

## Bonus and extended requirements

| Requirement | Status | Verification evidence |
|---|---|---|
| Cursor pagination, search and sorting | PASS | Isolated API popularity tests; real Atlas search and three cursor pages with exactly three unique synthetic posts; browser search |
| Dark and light theme | PASS | React theme test |
| Responsive desktop/mobile UI | PASS | Browser checks at 390, 768, 1024 and 1440 pixels; screenshots |
| Loading, errors and empty states | PASS | React feed tests |
| Image preview and removal | PASS | Composer test |
| Profile and logout | PASS | API profile stats and React logout tests |
| Concurrent engagement consistency | PASS | Parallel API likes and comments |
| Structured reusable code | PASS | Distinct frontend pages/components/hooks and backend models/app/server |
| Cloudinary hosted image upload | PASS | Authenticated ping, HTTP 200 delivery, diagnostic removal and browser acceptance with both isolated MongoDB and actual Atlas |
| Public two-user hosted functional acceptance | PASS | All 36 release checks passed; public repository independently verified |

The isolated suites continue to use MongoDB Memory Server. The expanded real Atlas/Cloudinary browser scenario passed on December 20 (31.8 seconds), including pre-write optimistic checks, duplicate likes, search, pagination and exact collections. Its exact synthetic records and cloud images were cleaned up.


## Final released production checklist

The final release was verified against the actual Vercel frontend and Render backend on December 20. All 36 functional checks passed after the session-restoration and security-header fixes were deployed. These timings are per-check elapsed durations, not performance benchmarks.

| # | Hosted requirement | Status | Elapsed |
|---|---|---|---:|
| 1 | Anonymous public feed | PASS | 629 ms |
| 2 | Two synthetic registrations | PASS | 6,316 ms |
| 3 | Login and logout | PASS | 6,310 ms |
| 4 | Duplicate registration | PASS | 4,337 ms |
| 5 | Invalid credentials | PASS | 2,576 ms |
| 6 | Authentication refresh persistence | PASS | 432 ms |
| 7 | Text-only post | PASS | 1,171 ms |
| 8 | Image-only post | PASS | 1,862 ms |
| 9 | Combined post | PASS | 1,623 ms |
| 10 | Empty post rejection | PASS | 482 ms |
| 11 | Real Cloudinary HTTPS delivery | PASS | 2,478 ms |
| 12 | Cross-user feed | PASS | 953 ms |
| 13 | Author username | PASS | 4 ms |
| 14 | Like and unlike | PASS | 447 ms |
| 15 | Duplicate like prevention | PASS | 1,186 ms |
| 16 | Optimistic like before write | PASS | 200 ms |
| 17 | Comment creation | PASS | 585 ms |
| 18 | Comment username | PASS | 11 ms |
| 19 | Optimistic comment before write | PASS | 0 ms |
| 20 | Engagement refresh persistence | PASS | 366 ms |
| 21 | Username and content search | PASS | 1,254 ms |
| 22 | Cursor pagination and Load More | PASS | 2,380 ms |
| 23 | Popularity sorting | PASS | 1,272 ms |
| 24 | Post detail navigation | PASS | 907 ms |
| 25 | Profile | PASS | 590 ms |
| 26 | Dark/light theme | PASS | 328 ms |
| 27 | Direct route refresh | PASS | 1,595 ms |
| 28 | Unauthorized mutations | PASS | 200 ms |
| 29 | Invalid input and file validation | PASS | 1,557 ms |
| 30 | Four responsive viewports | PASS | 1,047 ms |
| 31 | Mobile navigation | PASS | 509 ms |
| 32 | Browser console/network health | PASS | 1 ms |
| 33 | Loading, empty, error states | PASS | 8,387 ms |
| 34 | Exactly two collections | PASS | 9 ms |
| 35 | Stored engagement and usernames | PASS | 9 ms |
| 36 | Persistent images after refresh | PASS | 2,786 ms |

**Functional checks: 36 PASS, 0 FAIL, 0 SKIP, 0 BLOCKED.**

Supplementary release checks:

| Check | Result |
|---|---|
| HTTPS frontend availability | PASS |
| HTTPS backend health | PASS |
| Anonymous API feed | PASS |
| Intended CORS origin and preflight | PASS |
| Unauthorized-origin browser access | PASS (blocked as expected) |
| Deployed backend request origin | PASS |
| Backend security headers | PASS |
| Credential scan of loaded bundles and API responses | PASS |
| Frontend security-header completeness | PASS (all four intended headers match exactly) |
| Immediate post action during session restoration | PASS (guest controls hidden until real identity restored) |
| Anonymous GitHub repository access | PASS (HTTP 200; public metadata and source verified) |
| Confirmed Render cold-start timing | SKIP (no confirmed cold start observed) |
| Remote main and deployed frontend artifact match | PASS (origin/main fe8e4d5; all five assets byte-identical) |

Updated total across both checklists: **48 PASS, 0 FAIL, 1 SKIP, 0 BLOCKED (49 checks)**. The final public-repository gate passed. All 22 project requirements pass.


## Official assignment reconciliation

The four-page official 3W Full Stack Internship Assignment PDF was reviewed in full, including the embedded Round 1 submission form link. The 22-row matrix above decomposes its features and deliverables; the PDF groups them under five steps rather than numbering 22 separate requirements.

| Official PDF section | Coverage | Status |
|---|---|---|
| Step 1 (page 1), TaskPlanet reference and social UI inspiration | Candidate-supplied six screenshots reviewed; original responsive navy/blue social UI | PASS |
| Step 2 (pages 1-2), account, post, public feed, likes and comments | Matrix rows 1-15; hosted 36-check suite | PASS |
| Step 3 (page 2), React, Node/Express, MongoDB, approved styling | Public frontend/backend manifests and source; React, Express, MongoDB/Mongoose, Material UI and CSS. No Tailwind usage found in frontend sources, configuration or lockfile | PASS |
| Step 4 (page 2), simple responsive social UI, exactly two collections, authentication flow and immediate interactions | Matrix rows 1-17; hosted optimistic pre-write verification and Atlas collection assertions | PASS |
| Step 5 (pages 2-3), public GitHub link, separate code folders, Vercel/Render/Atlas deployment | Matrix rows 18-22; anonymous public GitHub tree/source and hosted deployment verified | PASS |
| Submission guidelines (page 3) | Round 1 Task Submission Form linked in PDF; deadline December 21, 2026 | Instructions verified; exact field list BLOCKED by Google sign-in |

All 22 project requirements are verified. The separate Google Form field-list verification requires signed-in access or the candidate's screenshots/questions. No response has been submitted.
