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
| 11 | Accurate likes/comments counts | PASS | API counter tests, UI updates |
| 12 | Authenticated likes | PASS | Concurrent requests and idempotent like/unlike tests |
| 13 | Authenticated comments | PASS | API comment/invalid/guest tests |
| 14 | Persist liker usernames | PASS | API and refreshed detail page |
| 15 | Persist commenter usernames | PASS | API and refreshed detail page |
| 16 | Immediate updates | PASS | Optimistic like/comment and rollback tests |
| 17 | Exactly two MongoDB collections | PASS | listCollections returns posts and users |
| 18 | Separate frontend and backend | PASS | Separate directories and lockfiles |
| 19 | Public GitHub repository | BLOCKED | Publication approval pending |
| 20 | Vercel frontend | BLOCKED | Deployment approval and configuration |
| 21 | Render backend | BLOCKED | Deployment approval and configuration |
| 22 | MongoDB Atlas | PASS | Actual socialloop database connected, ping 78 ms, readWrite role verified, posts/users collections listed |

## Bonus and extended requirements

| Requirement | Status | Verification evidence |
|---|---|---|
| Cursor pagination, search and sorting | PASS | API pagination, search and popularity tests |
| Dark and light theme | PASS | React theme test |
| Responsive desktop/mobile UI | PASS | Browser checks at 390, 768, 1024 and 1440 pixels; screenshots |
| Loading, errors and empty states | PASS | React feed tests |
| Image preview and removal | PASS | Composer test |
| Profile and logout | PASS | API profile stats and React logout tests |
| Concurrent engagement consistency | PASS | Parallel API likes and comments |
| Structured reusable code | PASS | Distinct frontend pages/components/hooks and backend models/app/server |
| Cloudinary hosted image upload | PASS | Authenticated ping, HTTP 200 delivery, diagnostic removal and browser acceptance with both isolated MongoDB and actual Atlas |
| Public release and two-user hosted acceptance | BLOCKED | Deployment approval |

The isolated suites continue to use MongoDB Memory Server. The separate real Atlas/Cloudinary browser scenario passed and its exact synthetic records and cloud images were cleaned up.
