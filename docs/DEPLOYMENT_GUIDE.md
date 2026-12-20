# Deployment guide

## Render backend

1. After approval, publish the existing repository to GitHub.
2. Create a dedicated Atlas database and restricted application user.
3. Configure Cloudinary image storage.
4. Connect the repository to Render using render.yaml (backend root directory).
5. Configure MONGODB_URI, JWT_SECRET, CLIENT_ORIGIN, CLOUDINARY_URL and NODE_ENV=production in Render. Render provides PORT. Omit LOCAL_IMAGE_STORAGE in production.
6. Verify the health endpoint. Do not put secrets in repository files.

## Vercel frontend

1. Import the same GitHub repository and select frontend as root.
2. Set VITE_API_URL to the Render URL followed by /api/v1.
3. Build using npm run build, output directory dist. SPA routing is configured in vercel.json.
4. Set CLIENT_ORIGIN in Render to the actual Vercel origin and redeploy if required.
5. Verify signup, login, each post type, public feed, likes, comments and persistence with two accounts.

Local development can use npm run dev:local, or LOCAL_IMAGE_STORAGE=true with a dedicated local MongoDB URI. Local files are intentionally excluded from deployment. Cloudinary is required on Render.

Free-tier backend cold starts may increase first-request latency. The frontend API timeout is 60 seconds.

Hosted verification and public release are pending approval and account credentials.
