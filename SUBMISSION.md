# Submission

## Links

| Item | Value |
|---|---|
| Live URL | TODO: fill in after the Vercel deploy |
| Walkthrough video | TODO: fill in after recording (also in `video-url.txt`) |
| Source repository | TODO: fill in the GitHub URL |
| Demo login | `alice@example.com`, `bob@example.com`, `carol@example.com`, password `docshare-demo` |
| Screenshots or GIF of login and editor | TODO: not in the repo yet (the build plan asks for them) |

## Documents

| File | Contents |
|---|---|
| `README.md` | Setup, env vars, migrate and seed, demo accounts, file types, scripts, tests, tradeoffs |
| `ARCHITECTURE.md` | Stack, data model, permissions, autosave, content storage, auth, errors, limitations |
| `AI_WORKFLOW.md` | Tools, where AI helped, problems found, what was rejected, verification |
| `SUBMISSION.md` | This inventory |
| `video-url.txt` | Walkthrough video link |
| `docs/DEPLOY.md` | Vercel and Neon steps |
| `docs/VIDEO_OUTLINE.md` | Walkthrough script |

## File inventory

Paths are relative to `ajaia-llc-assessment/`. Excluded: `node_modules/`, `.next/`, `test-results/`, `tsconfig.tsbuildinfo`, `next-env.d.ts`, and `src/generated/prisma/` (all gitignored or generated). `.env` and `.env.test` are local and gitignored.

### Config

- `package.json`, `package-lock.json`
- `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`
- `vitest.config.mts`, `playwright.config.ts`
- `prisma.config.ts`
- `.nvmrc`, `.gitignore`
- `.env.example`, `.env.test.example`
- `AGENTS.md`

### Database

- `prisma/schema.prisma`
- `prisma/migrations/20261221033218_init/migration.sql`, `prisma/migrations/migration_lock.toml`
- `prisma/seed.ts`

### App routes and pages (`src/app`)

- `layout.tsx`, `globals.css`, `favicon.ico`, `not-found.tsx`, `global-error.tsx`
- `(auth)/login/page.tsx`, `(auth)/login/login-form.tsx`
- `(app)/layout.tsx`, `(app)/logout-button.tsx`, `(app)/error.tsx`
- `(app)/(dashboard)/page.tsx`, `(app)/(dashboard)/loading.tsx`
- `(app)/documents/[id]/page.tsx`, `(app)/documents/[id]/not-found.tsx`
- `api/auth/login/route.ts`, `api/auth/logout/route.ts`
- `api/documents/route.ts`, `api/documents/[id]/route.ts`
- `api/documents/[id]/share/route.ts`, `api/documents/[id]/share/[userId]/route.ts`
- `api/import/route.ts`

### Components (`src/components`)

- `ui/`: `badge.tsx`, `button.tsx`, `dialog.tsx`, `input.tsx`, `select.tsx`, `spinner.tsx`
- `dashboard/`: `new-document-button.tsx`, `owned-document-row.tsx`, `upload-button.tsx`
- `editor/`: `document-view.tsx`, `editor-loader.tsx`, `editor.tsx`, `save-status.tsx`, `toolbar.tsx`, `use-document-save.ts`
- `share/`: `share-dialog.tsx`

### Library and server code

- `src/lib/domain/`: `access.ts`, `content.ts`, `import.ts`, `save-queue.ts`, `share.ts`
- `src/lib/http/`: `errors.ts`, `request.ts`, `schemas.ts`
- `src/lib/client/api.ts`, `src/lib/demo-accounts.ts`, `src/lib/format.ts`
- `src/server/auth/`: `authenticate.ts`, `password.ts`, `session.ts`, `token.ts`
- `src/server/db/client.ts`
- `src/server/documents/`: `commands.ts`, `queries.ts`

### Tests

- `tests/unit/`: `access.test.ts`, `authenticate.test.ts`, `content.test.ts`, `errors.test.ts`, `import.test.ts`, `password.test.ts`, `save-queue.test.ts`, `schemas.test.ts`, `session.test.ts`, `share.test.ts`
- `tests/e2e/`: `env.ts`, `global-setup.ts`, `golden-path.spec.ts`, `smoke.spec.ts`, `fixtures/imported-plan.md`

### Public assets

- The default Next.js SVGs in `public/` were deleted. `src/app/favicon.ico` remains.

### Spec and plan

Copies of the Kiro spec and the build plan are in `docs/spec/`: `requirements.md`, `design.md`, `tasks.md`, and `build_plan.md`.

## Checklist before sending

- [ ] Vercel deploy done, live URL filled in above and in `README.md`
- [ ] Migrations and seed run against the hosted database (`docs/DEPLOY.md`, step 4)
- [ ] Golden path checked in an incognito window on the live URL
- [ ] Video recorded, link in `video-url.txt` and above
- [ ] Screenshots or GIF added
- [ ] TODOs in `AI_WORKFLOW.md` resolved or removed
- [ ] Changes committed and pushed
