# DocShare

DocShare is a small collaborative document editor. Users sign in, create rich-text documents, share them with other users as editor or viewer, and import `.txt` and `.md` files. Edits save automatically.

Built with Next.js (App Router), TypeScript, Tailwind CSS v4, Prisma on Postgres, and Tiptap.

- Live URL: TODO (fill in after the Vercel deploy)
- Walkthrough video: see `video-url.txt` (TODO until recorded)

## Quick start (local)

Requirements: Node 24 (see `.nvmrc`) and a local Postgres server.

```bash
nvm use
npm install
createdb docshare
cp .env.example .env
```

Edit `.env`:

| Variable | Local value |
|---|---|
| `DATABASE_URL` | `postgresql://<your-user>@localhost:5432/docshare` |
| `DIRECT_URL` | same as `DATABASE_URL` |
| `SESSION_SECRET` | output of `openssl rand -base64 48` (at least 32 bytes, or the app throws) |

`.env.example` holds Neon-style placeholders. Replace both URLs with your local ones. `DATABASE_URL` is what the app uses at runtime. `DIRECT_URL` is what Prisma uses for migrations (`prisma.config.ts` reads `DIRECT_URL` first).

Create the tables, seed the demo users, and start the dev server:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Open http://localhost:3000. `npm run db:migrate` runs `prisma migrate dev`. Against a database that should only apply existing migrations, use `npm run db:deploy` instead.

`npm run db:seed` is idempotent. It upserts the three demo users by email and resets their passwords to the demo value.

## Demo accounts

The login page lists these accounts and fills the form when you click one.

| Name | Email | Password |
|---|---|---|
| Alice | `alice@example.com` | `docshare-demo` |
| Bob | `bob@example.com` | `docshare-demo` |
| Carol | `carol@example.com` | `docshare-demo` |

Remove or change these accounts before putting real data on a deployment.

## What it does

- Sign in and out with an email and password. Unauthenticated page requests redirect to `/login`. Unauthenticated API calls return 401.
- Dashboard with **My documents** and **Shared with me**. Create, rename, and delete (with a confirmation dialog).
- Editor with bold, italic, underline, headings 1 to 3, bulleted lists, and numbered lists.
- Autosave 800 ms after you stop typing. The header shows `Saving…`, `Saved`, or `Could not save` with a retry button.
- Sharing by email as **editor** or **viewer**. Only the owner can share, rename, or delete. Viewers get a read-only page with no toolbar.
- File import: `.txt` and `.md`, up to 1 MB. The import opens as a new document titled after the file name.

## Supported file types and limits

| Item | Limit |
|---|---|
| Import file types | `.txt`, `.md` (extension match is case-insensitive) |
| Import file size | 1 MB. Larger files return 413. Other types return 415 |
| Document title | 1 to 200 characters after trimming |
| Document content | Serialized JSON up to 1 MB plus 16 KB of wrapper headroom, nesting depth up to 20 |
| Session lifetime | 7 days |

Markdown headings 4 to 6 import as heading 3. Markdown features the editor does not have (links, images, code, block quotes, tables) are stripped to their text. Raw HTML in Markdown is sanitized with an allowlist.

## Scripts

| Script | What it runs |
|---|---|
| `npm run dev` | `next dev` |
| `npm run build` | `prisma generate && next build` |
| `npm run start` | `next start` |
| `npm run lint` | `eslint` |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | `vitest run` (unit and property tests) |
| `npm run test:e2e` | `playwright test` |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:deploy` | `prisma migrate deploy` |
| `npm run db:seed` | `tsx prisma/seed.ts` |

The Prisma client is generated into `src/generated/prisma` (gitignored). `npm run build` regenerates it. After a fresh clone, run `npx prisma generate` once before `npm run typecheck` or `npm test` if you have not built yet.

## Tests

### Unit and property tests

```bash
npm test
```

Runs the files in `tests/unit/` with Vitest and fast-check. At the time of writing: 10 files, 73 tests, all passing. No database is needed.

### End-to-end tests

The e2e run needs a separate Postgres database whose name contains `test`. The setup code refuses to run otherwise, because it truncates the `User`, `Document`, and `DocumentShare` tables.

```bash
createdb docshare_test
cp .env.test.example .env.test
```

Edit `.env.test` so `DATABASE_URL` and `DIRECT_URL` point at your `docshare_test` database. Without `.env.test`, the run falls back to `.env.test.example`, which has the author's local user name in it.

```bash
npx playwright install chromium
npm run test:e2e
```

Playwright runs `prisma migrate deploy`, truncates the tables, seeds the demo users, then builds and serves the app on port 3100 (`npm run build && npm run start -- -p 3100`). The first run takes a few minutes because of the build.

Specs in `tests/e2e/`:

- `golden-path.spec.ts`: Alice logs in, creates a document, types with the keyboard, applies headings and bold (toolbar and shortcut), waits for `Saved`, reloads and checks the content, shares with Bob as editor, logs out. Bob logs in and opens it from **Shared with me**. A second test imports `tests/e2e/fixtures/imported-plan.md`.
- `smoke.spec.ts`: the login page lists the demo accounts.

## Deployment

Vercel with a Neon database. Steps are in [docs/DEPLOY.md](docs/DEPLOY.md). The hosted deploy needs your own Neon and Vercel accounts.

## Deliberate tradeoffs (features not built)

These were cut to keep the scope small and the core flow solid.

- **Real-time collaboration.** Saves are last-write-wins. If two people edit the same document, the later save replaces the earlier one.
- **Comments.**
- **Version history.**
- **Rich permissions.** There are three roles (owner, editor, viewer), one level of sharing, and no groups, link sharing, or expiry.
- **PDF export.**
- **Image upload.**
- **OAuth or other sign-in providers.** Email and password only, with seeded accounts. There is no sign-up page.
- **`.docx` import.**

See [ARCHITECTURE.md](ARCHITECTURE.md) for known limitations and what I would do next.

## Documents

- [ARCHITECTURE.md](ARCHITECTURE.md): stack, data model, permissions, autosave, tradeoffs.
- [AI_WORKFLOW.md](AI_WORKFLOW.md): how AI tools were used and how the work was checked.
- [SUBMISSION.md](SUBMISSION.md): inventory of files and links.
- [docs/DEPLOY.md](docs/DEPLOY.md): Vercel and Neon deployment.
- [docs/VIDEO_OUTLINE.md](docs/VIDEO_OUTLINE.md): walkthrough script.
