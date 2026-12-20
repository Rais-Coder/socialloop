# Deployment guide

## Render backend

1. The private GitHub repository (https://github.com/Rais-Coder/socialloop.git) is configured as local origin. Push only after publication approval.
2. Use the verified dedicated Atlas database and restricted application user.
3. Use the existing verified Cloudinary account.
4. Connect the repository to Render using render.yaml (backend root directory).
5. Configure MONGODB_URI, JWT_SECRET, CLIENT_ORIGIN, CLOUDINARY_URL and NODE_ENV=production in Render. Render provides PORT. Set LOCAL_IMAGE_STORAGE=false (the Render blueprint sets it explicitly).
6. Verify the health endpoint. Do not put secrets in repository files.

## Vercel frontend

1. Import the same GitHub repository and select frontend as root.
2. Set VITE_API_URL to the Render URL followed by /api/v1.
3. Build using npm run build, output directory dist. SPA routing is configured in vercel.json.
4. Set CLIENT_ORIGIN in Render to the actual Vercel origin and redeploy if required.
5. Verify signup, login, each post type, public feed, likes, comments and persistence with two accounts.

Local development can use npm run dev:local, or LOCAL_IMAGE_STORAGE=true with a dedicated local MongoDB URI. Local files are intentionally excluded from deployment. Cloudinary is required on Render.

Free-tier backend cold starts may increase first-request latency. The frontend API timeout is 60 seconds.

Public release requires approval. Atlas and Cloudinary preflight and combined local-browser acceptance passed.

## Real service preflight

In Atlas, use Cluster0 > Connect > Drivers to obtain the actual cluster connection template. Configure the actual hostname and URL-encoded database password in backend/.env, selecting the socialloop database. The local URI has been verified against the configured Atlas cluster. Do not share the credential-bearing URI.

Run in backend:

    npm run verify:services

The command performs an Atlas connection, ping, checks the database name and readWrite role, initializes the existing two application models, and lists collections. It also authenticates to Cloudinary, uploads a temporary original image, checks HTTPS delivery, deletes that image and verifies the deleted resource.

To repeat the controlled real-service browser test, run from frontend:

    npm run test:real

This explicit opt-in browser scenario starts a local API using the configured real services and a local Vite frontend on ports 4002 and 5175. It creates randomly identified synthetic users and posts, then removes only their records and images. Standard npm test and npm run test:e2e remain isolated from Atlas.

The hosted service diagnostic is not a public Render/Vercel acceptance test.

An explicit independent Cloudinary browser check can be run without Atlas by setting SOCIALLOOP_SMOKE_DB=isolated before npm run test:real. It connects to MongoDB Memory Server and the real configured Cloudinary account. This scenario passed on December 20 and removed its synthetic data and two cloud images. It is not evidence of Atlas connectivity. Leave SOCIALLOOP_SMOKE_DB unset for actual Atlas acceptance. The Atlas mode passed on December 20 and verified removal of its exact generated accounts, posts and cloud images.

## Interrupted smoke recovery

Every controlled smoke test prints its random suffix before creating data. If a browser or test runner is forcibly interrupted, from backend run the following with that exact 16-character hexadecimal suffix (never a wildcard):

    npx tsx tests/cleanup-smoke.ts <exact-suffix>

The recovery tool verifies the configured socialloop database, restricts accounts to the two exact generated username/email pairs, finds only their posts and removes only their Cloudinary images. It verifies zero matching users/posts and confirms image deletion. It does not drop collections or the database.
