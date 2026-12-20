# Final acceptance report

## Local status

PASS for the core assignment application: the full backend and frontend compile, lint and run locally. The isolated API test suite (15), React test suite (9) and two-user Playwright scenario (1) passed. MongoDB collection names were verified as posts and users. The browser scenario verified persistence, guest access and four requested viewport widths. Local file uploads and retrieval were also verified.

The seven private reference files and environment files are excluded from Git. Both dependency audits report zero vulnerabilities.

## Deployment status

BLOCKED for public submission. GitHub publication, Vercel frontend, Render backend, Atlas database and Cloudinary storage require user account configuration and publication approval. Hosted two-user acceptance and hosted image verification remain outstanding.

## Limitations

Session tokens use sessionStorage with two-hour expiry. Embedded engagements are bounded. Popularity pagination shifts when counts change. Local runtime uses a dedicated isolated database and optional local file storage; hosted deployments require Atlas and Cloudinary.

Initial validated application commit: 6331687. Working directory, staged changes and committed history scans returned no leaks. Local startup and persistence after a server restart were verified. The local synthetic seed also ran successfully.
