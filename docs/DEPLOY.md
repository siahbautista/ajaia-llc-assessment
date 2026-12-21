# Deploying DocShare to Vercel with Neon

These steps need your own Neon and Vercel accounts.

## 1. Create the Neon database
1. Create a project at https://console.neon.tech (pick a region near your Vercel region).
2. Click **Connect**. Copy two strings:
   - **Pooled** (host contains `-pooler`): this is `DATABASE_URL`.
   - **Direct** (turn "Connection pooling" off): this is `DIRECT_URL`.
3. Both must end in `?sslmode=require`.

## 2. Generate a session secret
```bash
openssl rand -base64 48
```

## 3. Create the Vercel project
1. Push the repo to GitHub.
2. In Vercel, **Add New > Project**, import the repo. If the app is in a subfolder, set **Root Directory** to `ajaia-llc-assessment`.
3. Framework preset: Next.js. Build command: default (`npm run build`, which runs `prisma generate` first). Node version comes from `engines` (24.x).
4. Under **Environment Variables** (Production), add `DATABASE_URL` (pooled), `DIRECT_URL` (direct) and `SESSION_SECRET`.
5. Deploy. The first deploy works before migrations run, but pages that hit the database fail until step 4.

## 4. Migrate and seed from your machine
Run from `ajaia-llc-assessment/`. Inline variables override any local `.env`.
```bash
DIRECT_URL='<neon direct url>' DATABASE_URL='<neon direct url>' npm run db:deploy
DATABASE_URL='<neon pooled or direct url>' npm run db:seed
```
- `db:deploy` is `prisma migrate deploy`; it reads `DIRECT_URL`.
- `db:seed` upserts alice, bob and carol (`alice@example.com`, `bob@example.com`, `carol@example.com`) with password `docshare-demo`. It is safe to rerun; each run resets those three passwords to the demo value and touches nothing else.
- Change or remove the demo accounts if the deployment will hold real data.

## 5. Verify in an incognito window
1. Open the Vercel URL, log in as `alice@example.com` / `docshare-demo`.
2. Create a document, type text, apply bold and a heading. Wait for **Saved**.
3. Refresh. Content and formatting persist.
4. In a second incognito window (or another browser), log in as `bob@example.com`.
5. In Alice's window, share the document with Bob as editor. Bob sees it under **Shared with me** and can edit.
6. Upload a `.txt` or `.md` file; it opens as a new document.
7. Log out; reloading a document URL redirects to `/login`.

## Production notes
- Session cookie is `Secure` when `NODE_ENV=production` (Vercel sets this), `HttpOnly`, `SameSite=Lax`.
- State-changing routes compare the `Origin` header with the first `x-forwarded-host` value (falling back to `Host`).
- The app pool is capped at 3 connections per serverless instance; Neon's pooler handles fan-out.
- `src/generated/prisma` is gitignored and recreated by `prisma generate` during every build.
