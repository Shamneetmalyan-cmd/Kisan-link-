# KisanMilan

KisanMilan keeps its original website screens and uses a PostgreSQL backend for accounts and community data.

## Run locally

Requirements: Node.js 20+ and Docker Desktop running.

1. Copy `.env.example` to `.env` if you have not already done so.
2. Run `npm install` once to install packages.
3. Run `npm run dev`. It starts PostgreSQL with Docker Compose, waits for its health check, then starts the API and Vite together.
4. Open the local Vite URL, usually `http://localhost:5173`.

The API creates its tables and indexes when it first connects to PostgreSQL. Development creates an admin account and prints its credentials in the API terminal. Example farmer accounts and posts are seeded for the existing screens.

Sign-in and forgot-password accept an email or username (the part before `@` in the email, or a unique profile name). Forgot-password sends a 6-digit code to the account's saved email; the code expires after 10 minutes. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` in `.env` to enable email delivery, then restart the API. Reset codes are limited to five attempts and reset requests have cooldowns. Without SMTP settings, the sign-in page shows an administrator setup message.

The existing visual design is kept. Signup/login, profile setup, the community feed, likes, replies, follows, notifications, direct messages, and admin user blocking use the API. Admins can issue a one-time temporary password for a user; the user must replace it on the next sign-in. Existing passwords are never shown. The backend also exposes scheme, resource, market-price, weather, listing, report, and moderation endpoints for future use; no additional pages were added for them.

## Production setup

- Set `NODE_ENV=production`, a managed PostgreSQL `DATABASE_URL`, `ADMIN_EMAIL`, and an `ADMIN_PASSWORD` of at least 12 characters.
- Build with `npm run build`, then run the same-origin API and static site with `npm start`.
- Configure `DB_POOL_SIZE` for the database's connection limit. Use a managed pooler such as PgBouncer if app replicas need more connections.
- Configure an S3-compatible object store through the `S3_*` settings for shared image storage.
- Put the app behind HTTPS. Add monitoring, backups, shared rate limiting and deployment-specific load testing before a large launch.

PostgreSQL, indexes and connection pooling are a starting point for scaling; they do not guarantee capacity for one million users or any number of concurrent sessions. Capacity needs to be tested against the actual hosting and traffic.
