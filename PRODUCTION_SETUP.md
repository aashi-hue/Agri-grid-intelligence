# AgriGrid website — production setup and operations

This bundle is the **website/web application**. It is not a native mobile app. The current React website can later be packaged as an iOS/Android app (for example, with Capacitor) after the website is stable.

## 1. What is included in this code update

- Existing role workspaces for Farmer, Aggregator, Transporter and Processor retained.
- Admin role and a separate admin workspace with platform metrics, user management, listing management, feedback management, daily registration reports, an audit trail and API/database health.
- Backend endpoints for matching suggestions, processor directory, supply map clusters and residue traceability, which the current frontend already expected but the original backend did not provide.
- Canonical listing lifecycle: `Available → Requested → Collected → Received`, with event history.
- Email verification OTP, resend verification, forgot-password OTP and password reset.
- Public customer feedback form and administrator review queue.
- Optional Google Analytics 4 events and page views, Search Console verification support, SEO metadata, sitemap and robots.txt.
- Readiness health endpoint, request IDs, structured server error logs and rate limits.
- MongoDB backup and restore command-line scripts.

## 2. Install locally

Use Node.js 22 LTS or a current supported Node version.

### Backend

```bash
cd backend
npm install
cp .env.example .env
```

Fill in `backend/.env` locally. Do not commit it or upload it to GitHub.

Start the backend:

```bash
npm run dev
```

### Frontend

Open a second terminal:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

The Vite development server uses `http://127.0.0.1:5001` as the API by default. Set `VITE_API_URL` only when your local backend uses a different URL. In production the frontend uses same-origin `/api` requests.

## 3. Required Vercel environment variables

Set backend-only secrets on the **backend service** in Vercel:

| Variable | Purpose |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Random secret, at least 32 characters; use a newly generated value |
| `RESEND_API_KEY` | Resend transactional email API key |
| `EMAIL_FROM` | Sender address on a domain verified with Resend |
| `CLIENT_ORIGIN` | Optional comma-separated allowed browser origins, including `https://khetrix.cv,https://www.khetrix.cv` |
| `NODE_ENV` | Set to `production` |

Set frontend build variables on the **frontend service**:

| Variable | Purpose |
|---|---|
| `VITE_GA_MEASUREMENT_ID` | Optional GA4 measurement ID, such as `G-XXXXXXXXXX` |
| `VITE_GOOGLE_SITE_VERIFICATION` | Optional Search Console HTML-tag verification value |

Do not set a production `VITE_API_URL` when using the same Vercel project and `/api` rewrites. Vercel frontend builds must be redeployed after changing `VITE_*` variables.

### Email delivery setup

The new registration and password-reset flows send one-time codes through Resend. Before enabling new registrations:

1. Create a Resend account.
2. Verify a sender domain in Resend and publish the exact DNS records Resend provides.
3. Create an API key.
4. Set `RESEND_API_KEY` and `EMAIL_FROM` in the Vercel backend service.
5. Redeploy the backend and test registration, verification, forgot-password and reset-password end to end.

Until those values are configured, new registration intentionally returns a setup error instead of pretending that email verification succeeded. Existing accounts remain able to log in, subject to their account status.

## 4. Create the first administrator safely

Never add an Admin option to public registration. First register a normal account through the website and verify its email. Then, from a trusted computer with the backend environment configured:

```bash
cd backend
npm install
npm run admin:promote -- your-verified-email@example.com
```

This promotes that existing verified account to `Admin`. Sign out of the website and sign in again so the new role is loaded. The admin workspace is protected by backend role checks; hiding the UI alone is not the security boundary.

To grant another administrator, repeat the command for another verified account. Protect access to the production MongoDB URI and this command.

## 5. Google Analytics 4

1. Create a GA4 property and a Web data stream for `https://khetrix.cv`.
2. Copy the measurement ID (`G-...`).
3. Set `VITE_GA_MEASUREMENT_ID` on the Vercel frontend service and redeploy.
4. Verify page views and events in GA4 Realtime / DebugView.

The client emits page views plus `sign_up`, `login`, `listing_created`, `collection_request`, `collection_collected`, `collection_received` and `feedback_submitted`. Use `sign_up` as the acquisition event and `collection_request` / `collection_received` as downstream conversion events when configuring GA4 funnel exploration. The admin dashboard's daily new-user chart is database-derived and does not depend on GA4.

## 6. Google Search Console

1. Add `khetrix.cv` as a Domain property in Search Console.
2. Publish the TXT record Google gives you in Ola.cv DNS. Do not substitute Vercel's A/CNAME records for Google's TXT record.
3. Verify ownership.
4. Optionally use the HTML-tag method: set `VITE_GOOGLE_SITE_VERIFICATION` to the verification content value, then redeploy.
5. Submit `https://khetrix.cv/sitemap.xml` in Search Console.

Search Console setup and verification happen in Google's account; the code only supports the verification meta tag and sitemap.

## 7. Uptime and error monitoring

The backend exposes `https://khetrix.cv/api/health`. It returns HTTP 200 only when the API can connect to MongoDB; otherwise it returns HTTP 503. Configure an external uptime monitor (for example, UptimeRobot) to check this URL and send alerts to the responsible team. Server-side errors are written as structured logs with request IDs, which can be inspected in Vercel runtime logs.

For full exception aggregation, alert routing and release tracking, connect a dedicated error-monitoring service such as Sentry and configure its DSN/SDK according to your organisation's account. That external account is not provisioned by this source bundle.

## 8. MongoDB backup and recovery

Prefer enabling MongoDB Atlas scheduled/continuous backups for production when your Atlas plan supports them. The scripts below provide an additional manual backup path; they require MongoDB Database Tools (`mongodump` and `mongorestore`) installed on the machine running the command.

Create a backup:

```bash
cd backend
npm run db:backup -- ./backups/agrigrid-backup.archive.gz
```

Restore is destructive and replaces collections in the target database. Test recovery against a separate staging database first. Only after checking the target and archive, run:

```bash
CONFIRM_DATABASE_RESTORE=YES npm run db:restore -- ./backups/agrigrid-backup.archive.gz
```

Store backup archives encrypted and separately from the production database. Do not commit archives to Git.

## 9. Core end-to-end acceptance tests

Use separate test accounts for each role.

1. Farmer: register, verify email, log in, create a residue listing with coordinates.
2. Aggregator: find the available listing and request collection.
3. Transporter: see the requested pickup and mark it collected.
4. Processor: view collected material and confirm receipt.
5. Any authorized participant: open the residue passport and verify its event timeline.
6. Administrator: open overview, search users/listings, change a regular user's role or access, manage listing status, review feedback and inspect service health.
7. Authentication: log out/in, request a password-reset code and set a new password.
8. Public feedback: submit a feedback item and verify it appears in the Admin Feedback queue.
9. Analytics: verify events in GA4 Realtime after configuration.
10. Deployment: confirm both custom domain records, Vercel domain validation, HTTPS certificate and `/api/health` response.

## 10. Items that depend on external configuration or a product decision

- Email OTP/password reset require a verified Resend sender and credentials.
- GA4 traffic analytics require a measurement ID and Google property.
- Search Console requires Google ownership verification.
- External uptime notifications require an uptime-monitor account.
- Database scheduled backups depend on Atlas plan/settings or an externally scheduled job.
- Payment gateway testing is not implemented because the current AgriGrid code has no payment workflow. Do not add a payment integration unless the product owner confirms what payment is for and which provider to use.
- Native app packaging is deliberately deferred until website acceptance tests pass.

## Security notes

- Keep `.env`, API keys, database connection strings, reset codes and JWT secrets out of Git, screenshots and shared archives.
- Rotate any MongoDB password or JWT secret that has previously appeared in a screenshot, ZIP or repository history.
- Use a strong database password and restrict MongoDB Atlas network access to the narrowest practical range. Avoid leaving `0.0.0.0/0` enabled longer than necessary.
- Review Vercel logs and the audit trail periodically. Do not share production database exports with collaborators.
