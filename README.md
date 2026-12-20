# SocialLoop

**Connect. Share. Engage.**

SocialLoop is a mini social media application built by Rais Saaim Ravish for the 3W Business Private Limited Full Stack Internship assignment (Round 1).

Users can register, publish text or images, explore a public feed, like posts and comment. SocialLoop uses original branding, a navy and blue visual system, and responsive Material UI components.

## Application screenshots

These screenshots were captured from the running application with synthetic test users and an original landscape illustration.

![Desktop social feed](docs/screenshots/feed-1440.png)

![Mobile social feed](docs/screenshots/feed-390.png)

## Features

- Email and username registration, bcrypt password hashing, JWT sign-in and logout.
- Public feed, text-only, image-only and combined posts, image preview and removal.
- Server-side search, stable cursor pagination and most-liked/most-commented filters.
- Idempotent likes, paginated comments and optimistic updates with rollback.
- Profile posts and real engagement statistics.
- Dark/light themes, responsive sidebar and mobile bottom navigation.

## Stack and architecture

React, Vite, TypeScript, Material UI, React Router, Axios and TanStack Query. Node.js, Express, Mongoose, MongoDB, bcryptjs, JWT, Zod and Multer. Cloudinary handles hosted image storage.

    Browser (React + TanStack Query)
                 |
             REST API
                 |
           Express + Mongoose
             /        |
          users      posts (embedded likes and comments)
                       |
                    Cloudinary images

Exactly two collections store application data. See [architecture](docs/ARCHITECTURE.md) and [API documentation](docs/API_DOCUMENTATION.md).

## Start locally on Windows

Prerequisites: Node.js 22 and npm. From the project root:

    cd backend
    npm ci
    npm run dev:local

In a second terminal:

    cd frontend
    npm ci
    npm run dev

The development launcher uses an isolated MongoDB server inside the workspace and stores local uploaded images under backend/.uploads. It reuses the verified MongoDB executable when available and otherwise downloads MongoDB on first startup. It generates a temporary JWT signing secret. The database and images persist across restarts, while sessions require sign-in again.

- Frontend: http://localhost:5173
- API health: http://localhost:4000/health
- API prefix: http://localhost:4000/api/v1

To use an existing MongoDB instance, copy backend/.env.example to backend/.env, set a connection URI, random JWT secret (32+ characters) and allowed frontend origin. Set LOCAL_IMAGE_STORAGE=true for local files or configure CLOUDINARY_URL. Then use npm run dev instead of npm run dev:local. Never commit credentials.

The frontend development server proxies /api/v1 to localhost:4000. Set VITE_API_URL in frontend/.env for another API origin.

## Testing and build

From backend:

    npm test
    npm run lint
    npm run build

From frontend:

    npm test
    npm run build
    npx playwright install chromium
    npm run test:e2e

For this workspace, set PLAYWRIGHT_BROWSERS_PATH to D:/SocialLoop/.dist/browsers before browser tests to reuse the installed Chromium. The backend test suites create isolated databases and use injected storage adapters. Browser tests start isolated servers on ports 5174 and 4001, independently of the local development servers.

See [test report](docs/TEST_REPORT.md), [security review](docs/SECURITY_REVIEW.md), and [requirements matrix](docs/REQUIREMENTS_MATRIX.md).

## Database

Users store username, normalized username, unique normalized email, password hash and timestamps. Posts store author ID, author username, text, image URL, image public ID, embedded likes and comments, count fields and timestamps.

Likes store user ID, username and timestamp; comments add a unique ID and text. Atomic conditional database updates prevent duplicate likes and maintain count consistency.

## Deployment

The repository includes Render and Vercel configuration. Follow the [deployment guide](docs/DEPLOYMENT_GUIDE.md). The frontend and backend have been deployed and passed hosted functional acceptance. Atlas and Cloudinary passed direct and hosted browser acceptance. The repository is public, and the two fixes are deployed and verified.

## Limitations

- Session tokens are stored in sessionStorage and expire after two hours.
- Likes and comments are capped at 5,000 each per post to bound MongoDB document growth.
- Popularity sort positions can change between pagination requests.
- The configured Atlas and Cloudinary services passed direct and browser acceptance tests. The public Render and Vercel deployment passed hosted functional acceptance.

Optional local seed: with the development API running, execute npm run seed:local from backend. It creates fictional accounts and genuine stored engagement. Every run adds a fresh synthetic dataset; production use is disabled.

Final local verification: 15 backend tests, 9 frontend tests and 1 browser scenario passed. Both builds and lint passed, and dependency audits report zero vulnerabilities.

## Configured cloud services

From backend, run `npm run verify:services` to verify the ignored .env file without printing credentials. The December 20 check confirmed Cloudinary authentication, actual image upload, HTTPS delivery and verified deletion. Atlas initially failed DNS discovery with a placeholder hostname. The actual Cluster0 URI was subsequently configured, its duplicate assignment prefix removed, and the socialloop database path corrected. The final connection took 1,146 ms and ping took 78 ms; the readWrite role and exactly posts/users collections were verified.

The combined cloud-service acceptance test passed on December 20 (40.3 seconds), and cleanup removed its exact generated users, posts and cloud images. To repeat it, run `npm run test:real` from frontend with the configured Playwright Chromium installation. This explicitly uses real services and cleans only uniquely generated smoke-test data. Standard browser tests use dedicated isolated ports 4001 and 5174; ordinary local startup remains 4000 and 5173.

## Run against the verified configured cloud services

The existing ignored backend/.env selects Atlas and Cloudinary (LOCAL_IMAGE_STORAGE=false). Use two terminals:

Backend:

    cd backend
    npm run dev

Frontend:

    cd frontend
    npm run dev

Frontend http://localhost:5173, API http://localhost:4000/health. The alternative npm run dev:local uses an isolated database and local image files.

## Final local acceptance

The latest verification on December 20 used the already configured Atlas and Cloudinary services. Atlas connected in 569 ms, ping took 81 ms, the selected database was socialloop, the readWrite role was confirmed, and the only collections were posts and users. Cloudinary authenticated ping completed in 794 ms and the diagnostic upload returned HTTP 200 over HTTPS before verified deletion.

The latest isolated suites passed (15 backend, 9 frontend, 1 Playwright). The expanded controlled Atlas/Cloudinary browser test passed in 31.8 seconds, with optimistic like/comment state checked before server writes, concurrent duplicate-like prevention, unlike, search, cursor pagination and exact collection verification. All controlled test data and images were removed.

The verified public repository is configured as local origin: https://github.com/Rais-Coder/socialloop.git. Changing repository visibility or deploying additional commits requires approval.


## Live application and production verification

- Frontend: https://socialloop-demo.vercel.app
- Backend: https://socialloop-api.onrender.com
- API health: https://socialloop-api.onrender.com/health
- Repository: https://github.com/Rais-Coder/socialloop (public)

The hosted browser scenario passed 36/36 functional checks; the independent unapproved-origin browser check also passed. The run used the actual Render backend for 96 observed API requests, scanned five frontend assets and 96 API responses with zero credential matches, and verified exact cleanup of two synthetic accounts, three posts and two Cloudinary images. Warm health was observed at 74 ms; browser feed ready at 394 ms; text post 249 ms; actual image post upload 1,498 ms. See docs/TEST_REPORT.md for all measurements and cold-start qualification.

The two production findings are resolved in the verified release: authenticated controls wait for session restoration, and deployed Vercel responses match the explicit CSP, nosniff, frame and referrer headers. Anonymous GitHub now returns HTTP 200; the repository, README and frontend/backend source are public.

To repeat deployed acceptance without launching localhost servers, run npm run verify:production in backend, then npm run test:production in frontend. The hosted test uses the ignored backend .env for checked, exact synthetic cleanup only. No deployment or visibility changes are performed by these commands.

## Final release verification

Public main at the final gate is fe8e4d569742f159615dc126189bb6f563aac8aa, including release 7fb21c2 and fix commit 7c81cbdd86b9196ae073936b2870caa3a445a4448. All five referenced Vercel assets are byte-identical to the local production build with the deployed API URL. All configured headers match. Three production Playwright scenarios passed, including all 36 functional checks, unauthorized-origin CORS and delayed-session restoration. CSP allowed real API requests, authentication, Cloudinary images and styling. Final gate release checks: 48 PASS, 0 FAIL, 1 SKIP (no confirmed cold start), 0 BLOCKED.

The release verification observed 97 actual API requests, zero unexpected browser/network errors, and zero credential matches across five assets and 96 readable API responses. Final exact synthetic cleanup removed three users, three posts and two Cloudinary images. Atlas collection count remains exactly two.

**All 22 official project requirements pass.** The final public repository and deployment gate passed. The official Google Form requires signed-in access to verify its exact question list; submission remains the candidate's responsibility.


## Public submission gate

Anonymous GitHub and public repository metadata returned HTTP 200 (visibility public). Main contains the eight intended commits and the public README and frontend/backend source are accessible. All seven private reference files and checked environment-file paths return HTTP 404. The complete reachable public history has no Gitleaks findings. Frontend availability, health, CORS and the five byte-identical deployed frontend assets were reverified. No production data was changed during this gate.
