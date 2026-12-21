# Architecture

DocShare is one Next.js App Router application. It serves the pages and a small JSON API from the same codebase, stores data in Postgres through Prisma, and edits documents with Tiptap.

## Stack and reasons

| Choice | Reason |
|---|---|
| Next.js 16 (App Router), TypeScript strict | One deployable for UI and API. Server components load data, so pages need no client fetch for the first render |
| Tailwind CSS v4, hand-written components in `src/components/ui` | About a dozen small components. A component library would add more than it saves. Dialogs use the native `<dialog>` element |
| Prisma with `@prisma/adapter-pg`, Postgres (Neon when hosted) | Typed client and `prisma migrate`. The generated client goes to `src/generated/prisma` and is gitignored |
| `node:crypto` for auth | scrypt for passwords, HMAC-SHA256 for session tokens. No auth dependency for a fixed set of seeded users |
| Tiptap (`@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`) | Gives bold, italic, underline, headings, and lists. Unused starter-kit features (strike, code, code block, block quote, horizontal rule, link) are turned off in `src/components/editor/editor.tsx` |
| `marked` and `sanitize-html` | Markdown parsing and HTML sanitizing are both easy to get wrong by hand |
| Zod | Validation at every input boundary |
| Vitest, fast-check, Playwright | Property tests for the pure logic, one end-to-end flow for the product |

## Layers

1. **Routes and pages** (`src/app`) parse input, resolve the session, call a use case, and map the result to HTTP.
2. **Use cases** (`src/server/documents/queries.ts`, `commands.ts`) load rows, call the permission resolver, and write.
3. **Pure domain** (`src/lib/domain`) has no framework or database imports: `access.ts`, `share.ts`, `content.ts`, `import.ts`, `save-queue.ts`.
4. **HTTP helpers** (`src/lib/http`): `AppError`, the `handle` wrapper, request checks, Zod schemas.
5. **Data** (`src/server/db/client.ts`, `prisma/schema.prisma`).

## Data model

Defined in `prisma/schema.prisma`.

- `User`: `id` (uuid), `name`, `email` (unique, stored lowercase), `passwordHash`, `createdAt`.
- `Document`: `id` (uuid), `title` (default `Untitled`), `contentJson` (JSON), `ownerId`, `createdAt`, `updatedAt`. Deleting a user deletes their documents.
- `DocumentShare`: `id`, `documentId`, `userId`, `role` (`editor` or `viewer`), `createdAt`. Unique on `(documentId, userId)`. Deleting a document or user deletes the share rows.

Ownership lives only in `Document.ownerId`. A share row never represents the owner, and `checkShareTarget` rejects sharing with the owner.

## Permission model

Roles are `owner`, `editor`, and `viewer`. Actions are `view`, `edit`, `rename`, `share`, and `delete`. `PERMISSIONS` in `src/lib/domain/access.ts` is the whole policy:

| Role | view | edit | rename | share | delete |
|---|---|---|---|---|---|
| owner | yes | yes | yes | yes | yes |
| editor | yes | yes | no | no | no |
| viewer | yes | no | no | no | no |

Two pure functions decide access:

- `resolveRole(userId, doc, shares)` returns `owner` if the user owns the document, the share's role if a share exists, otherwise `null`.
- `authorize(role, action)` returns allowed, 403 (role lacks the action), or 404 (no role).

A user with no role gets 404, so the API does not reveal that a document exists. The one place that calls both functions for data access is `loadAuthorized` in `src/server/documents/queries.ts`. Every read and mutation of a document (`getDocumentForUser`, `updateDocument`, `deleteDocument`, `addShare`, `removeShare`) goes through it. `PATCH /api/documents/[id]` checks `rename` when a title is sent and `edit` when content is sent. The client never decides who owns what. The UI hides buttons by role for clarity, but the server enforces the rules.

The document page (`src/app/(app)/documents/[id]/page.tsx`) turns both 403 and 404 into a not-found page.

## Autosave

`src/lib/domain/save-queue.ts` is a small state machine with injected `send` and timer functions, so tests drive it with fake timers.

- `push(value)` stores the value in a single pending slot and restarts an 800 ms timer. Pushes during the wait overwrite the slot.
- At most one `send` is in flight. If new pushes arrive during a send, the pending slot is sent after it finishes. Only the latest value is sent (latest wins).
- A failed send keeps the value, sets the status to `error`, and waits for `retry()`.
- `flush()` cancels the timer and sends until nothing is pending or a send fails.
- Status is `idle`, `saving`, `saved`, or `error`.

`src/components/editor/use-document-save.ts` connects the queue to the page. It sends only the fields that changed since the last successful save (title, content, or both). It flushes on `visibilitychange` (when hidden), on `pagehide`, and on unmount. During a flush it sets `keepalive` on the request so the browser can finish it while the page unloads (`src/lib/client/api.ts` skips `keepalive` for bodies over 60 KB, near the browser limit). While the status is `saving` or `error`, a `beforeunload` handler asks the browser to confirm leaving.

## Content storage and import

Content is stored as Tiptap JSON in `Document.contentJson`, never as HTML. `src/lib/domain/content.ts` defines a strict Zod schema: a `doc` of paragraphs, headings (levels 1 to 3), bullet and ordered lists with list items, text with bold, italic, or underline marks, and hard breaks. Unknown keys and node types are rejected. Content is parsed against it on every write, with a 1 MB size cap and a depth cap of 20 checked first, iteratively, so hostile nesting cannot overflow the stack. The editor also parses `getJSON()` output before pushing it to the queue.

Import (`src/lib/domain/import.ts`, route `src/app/api/import/route.ts`):

- `.txt`: blank-line separated blocks become paragraphs, single newlines become hard breaks.
- `.md`: `marked` renders HTML, then `sanitize-html` keeps only `p, h1-h3, ul, ol, li, strong, em, u, br`, with no attributes and no URL schemes. Heading levels 4 to 6 map to 3. `htmlToContent` then converts the sanitized HTML to Tiptap JSON, and the result goes through `parseContent`. Unsupported structure cannot reach the database.
- The route checks the session, the `Origin` header, `Content-Length`, and the file type and size, in that order.

Conversion runs on the server with a small hand-written converter over the sanitized HTML. It needs no DOM, so there is no `@tiptap/html` dependency.

## Authentication

- `src/server/auth/password.ts`: scrypt with a 16-byte random salt, 64-byte key, stored as `scrypt$<salt>$<key>`, compared with `timingSafeEqual`.
- `src/server/auth/token.ts`: token is `base64url(payload).base64url(hmac)` with payload `{ uid, exp }`. Verification recomputes the HMAC, requires the signature to be canonical base64url, compares with `timingSafeEqual`, then checks expiry.
- `src/server/auth/session.ts`: cookie `docshare_session`, `HttpOnly`, `SameSite=Lax`, `Secure` in production, 7 days. `SESSION_SECRET` must be at least 32 bytes. `getSessionUser` re-reads the user from the database on every request, so a deleted user loses access at once.
- `src/server/auth/authenticate.ts`: for an unknown email it verifies against a dummy hash, so the response time and the 401 message match a wrong password.
- Route protection: the `(app)` layout calls `requireUser()` and redirects to `/login`. API routes call `requireUserApi()`, which throws a 401. There is no middleware.

## Error handling

All route handlers are wrapped in `handle` (`src/lib/http/errors.ts`). It returns `{ error: { code, message } }` for every failure.

| Status | Meaning |
|---|---|
| 400 | Invalid input (Zod), invalid JSON, self-share |
| 401 | No valid session |
| 403 | Role lacks the action, or cross-origin request |
| 404 | No access or no such document, unknown share target |
| 409 | Document already shared with that user |
| 413 | Upload or converted content over the limit |
| 415 | Wrong content type or file type |
| 500 | Unknown error. Logged on the server, generic message to the client |

Pages have `error.tsx`, `global-error.tsx`, `not-found.tsx`, and a dashboard `loading.tsx`.

CSRF defence: `SameSite=Lax` cookies, JSON-only mutation routes that reject other content types (a cross-site form cannot send `application/json`), and an `Origin` check on logout, document delete, share revoke, and import.

## Tradeoffs and known limitations

- **Last write wins.** There is no version check on save. Two editors on one document can overwrite each other. Real-time collaboration was cut.
- **No login CSRF check.** `POST /api/auth/login` does not check `Origin`. A third-party site could sign a visitor in to a known account. The demo accounts make this low impact here, but a real deployment should add the check.
- **Origin check is partial.** Login, `POST /api/documents`, `PATCH`, and `POST .../share` rely on the JSON content-type rule and `SameSite=Lax`, not on `requireSameOrigin`. A request with no `Origin` header is allowed through where the check runs.
- **No rate limiting** on login or any other route.
- **No sign-up, password reset, or account management.** Users are seeded.
- **Stateless sessions.** A token cannot be revoked before its 7-day expiry, except by deleting the user or changing `SESSION_SECRET`. Logout only clears the cookie.
- **Share changes are not live.** A user sees a new share after reloading the dashboard.
- **Import is lossy.** Links, images, code, tables, and block quotes are reduced to text.
- **Best-effort flush on close.** A request sent during page unload with `keepalive` can still be dropped by the browser.
- **Cut features:** real-time collaboration, comments, version history, rich permissions, PDF export, image upload, OAuth, and `.docx` import.

## What I would do next

1. Add an `updatedAt` check on `PATCH` and return 409 on a stale write, then show a "reload" prompt.
2. Move the `Origin` check into the `handle` wrapper so every state-changing route gets it, login included.
3. Add rate limiting on login.
4. Add a session version on `User` so logout and password changes revoke tokens.
5. Add version history by snapshotting `contentJson` on a timer.
6. Add real-time editing with a CRDT (Yjs through Tiptap) once the data model needs it.
7. Add Playwright cases for the viewer role and the failed-save retry.
