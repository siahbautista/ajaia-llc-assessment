# Design Document

## Overview

DocShare is a single Next.js App Router application in `ajaia-llc-assessment/`, with source in `src/`. It serves the UI and a small JSON API from one codebase, stores data in Postgres through Drizzle, and edits documents with Tiptap.

Key decisions (database layer is Prisma on Neon, per your call):

| Decision | Choice | Reason |
|---|---|---|
| Framework | Latest stable Next.js, TypeScript strict | Requirement 11.1 |
| Styling | Tailwind CSS v4, hand-written components | No shadcn. Roughly 10 small components, so a component library would add more than it saves |
| ORM | Prisma with `@prisma/adapter-pg`, on Neon Postgres | Matches your other codebases (qpoint uses Prisma), typed client, `prisma migrate`, and Neon is the hosted database on Vercel |
| Auth | `node:crypto` scrypt hashing and HMAC-SHA256 signed cookie | Requirement 11.2, zero auth dependencies |
| Editor | Tiptap with `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit` | Starter kit supplies bold, italic, underline, headings, and lists. The unused marks are switched off |
| Import | `marked` and `sanitize-html`, then HTML to Tiptap JSON | Decision recorded: option A. Hand-rolling Markdown parsing is risky and sanitizing by hand is unsafe |
| Validation | `zod` | Required at the API boundary (Requirement 7.1) |
| Tests | Vitest for pure logic, Playwright for one end-to-end flow | Requirement 9 |

Total runtime dependencies: `next`, `react`, `react-dom`, `@prisma/client`, `@prisma/adapter-pg`, `zod`, `@tiptap/*` (3), `marked`, `sanitize-html`. Dev: `typescript`, `tailwindcss`, `prisma`, `fast-check`, `vitest`, `@playwright/test`, `eslint`, `tsx`.

The exact HTML-to-JSON converter (`@tiptap/html` server entry) is confirmed during implementation. If it needs a DOM shim that adds weight, conversion moves to the browser, where the editor already holds a DOM, and the API accepts the converted JSON. The API still validates it against the content schema.

### Design principles applied

- **Domain first.** The permission model is a table of role by action, in a pure module. It is the only place that decides access.
- **Boundaries hold the guards.** Zod parses requests, cookies, and uploads once at the edge. Inner code trusts its types.
- **Deep modules.** Each module below has a small interface and hides its detail (the resolver, the save queue, the importer).
- **Illegal states unrepresentable.** Roles, actions, and save status are closed unions. Document content is a branded, validated type.

## Architecture

```mermaid
flowchart LR
  Browser -->|pages| RSC[Server components]
  Browser -->|fetch JSON| API[Route handlers]
  RSC --> Session[session.ts]
  API --> Session
  RSC --> Docs[documents repo]
  API --> Docs
  API --> Import[import pipeline]
  Docs --> Access[access.ts pure]
  API --> Access
  Docs --> DB[(Postgres via Drizzle)]
```

Layers, from the outside in:

1. **Route handlers and pages** parse input, resolve the session, call a use-case function, and map the result to HTTP.
2. **Use cases** in `src/server/documents` load data, call the pure resolver, and write.
3. **Pure domain** in `src/lib/domain` has no framework or database imports: access rules, share rules, content schema, import conversion helpers, the save queue.
4. **Data** is the Drizzle schema and client.

### Directory layout

```text
ajaia-llc-assessment/
  src/
    app/
      (auth)/login/page.tsx
      (app)/layout.tsx              header, session gate
      (app)/page.tsx                dashboard
      (app)/documents/[id]/page.tsx editor page
      api/auth/login/route.ts
      api/auth/logout/route.ts
      api/documents/route.ts
      api/documents/[id]/route.ts
      api/documents/[id]/share/route.ts
      api/documents/[id]/share/[userId]/route.ts
      api/import/route.ts
      globals.css
      layout.tsx
    components/
      ui/                           Button, Input, Dialog, Badge, Spinner
      dashboard/                    DocumentList, NewDocumentButton, UploadButton
      editor/                       Editor, Toolbar, SaveStatus, TitleInput
      share/                        ShareDialog
    lib/
      domain/
        access.ts                   role x action table, resolver
        share.ts                    share validation rules
        content.ts                  Tiptap JSON schema
        save-queue.ts               debounced single-flight queue
        import.ts                   txt and md to content
      http/
        errors.ts                   AppError, error response shape
        schemas.ts                  Zod request schemas
    server/
      db/client.ts                  Prisma client singleton with pg adapter
      auth/password.ts, session.ts
      documents/queries.ts, commands.ts
  prisma/
    schema.prisma
    migrations/
    seed.ts
  prisma.config.ts
  tests/unit/, tests/e2e/
```

## Components and Interfaces

### Access resolver (`lib/domain/access.ts`)

```ts
type Role = "owner" | "editor" | "viewer";
type Action = "view" | "edit" | "rename" | "share" | "delete";

const PERMISSIONS: Record<Role, ReadonlySet<Action>> = {
  owner: new Set(["view", "edit", "rename", "share", "delete"]),
  editor: new Set(["view", "edit"]),
  viewer: new Set(["view"]),
};

type Decision =
  | { ok: true; role: Role }
  | { ok: false; status: 403 | 404 };

function resolveRole(userId: string, doc: { ownerId: string }, shares: readonly { userId: string; role: "editor" | "viewer" }[]): Role | null;
function authorize(role: Role | null, action: Action): Decision;
```

`authorize(null, _)` returns 404 so that document existence stays hidden. A role without the action returns 403. Every route and page loads the document and its share row for the session user, then calls `resolveRole` and `authorize`. No other code compares user IDs for permissions.

### Share rules (`lib/domain/share.ts`)

```ts
type ShareRejection = "unknown_user" | "self" | "already_shared";
function checkShareTarget(owner: User, target: User | null, existing: readonly { userId: string }[]): ShareRejection | null;
```

### Content schema (`lib/domain/content.ts`)

A Zod schema for the Tiptap document: a `doc` node holding only the allowed node types (`paragraph`, `heading` levels 1 to 3, `bulletList`, `orderedList`, `listItem`, `text`, `hardBreak`) and allowed marks (`bold`, `italic`, `underline`). Content must parse against it on every write. A size cap of 1 MB serialized bounds a save.

### Save queue (`lib/domain/save-queue.ts`)

A pure state machine with injected `send` and timer functions, so tests can drive it with fake timers.

```ts
type SaveStatus = "idle" | "saving" | "saved" | "error";
interface SaveQueue<T> {
  push(value: T): void;     // schedules a send after 800 ms of quiet
  retry(): void;
  flush(): Promise<void>;   // sends pending value now
  subscribe(listener: (s: SaveStatus) => void): () => void;
}
```

Rules: at most one `send` in flight. While one is in flight, `push` overwrites a single pending slot. When the in-flight send resolves, the pending slot sends if present. On failure the pending value is kept, the status becomes `error`, and `retry` resends the latest value.

The editor component wires `push` to Tiptap's `onUpdate`, calls `flush` on `visibilitychange` and `pagehide`, and registers a `beforeunload` warning while status is not `saved`.

### Import pipeline (`lib/domain/import.ts`)

```ts
function titleFromFilename(name: string): string;
function textToContent(text: string): Content;          // blank-line separated paragraphs
function markdownToHtml(md: string): string;            // marked, then sanitize-html with a tag allowlist
function validateUpload(name: string, size: number): UploadRejection | null;
```

The allowlist for `sanitize-html` matches the content schema: `p, h1-h3, ul, ol, li, strong, em, u, br`. Anything else is stripped. The HTML is converted to Tiptap JSON and then parsed with the content schema, so unsupported structure never reaches the database.

### Auth (`server/auth`)

- `password.ts`: `hashPassword` and `verifyPassword` using `scrypt` with a per-user random salt and `timingSafeEqual`.
- `session.ts`: token is `base64url(payload).base64url(hmac)`, where payload is `{ uid, exp }`. `verifyToken` checks the HMAC with `timingSafeEqual`, then expiry. Cookie flags: `HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`, 7-day lifetime. `SESSION_SECRET` comes from the environment and must be at least 32 bytes.
- `getSessionUser()` returns the user or `null`. Pages call `requireUser()` which redirects to `/login`. Routes call `requireUserApi()` which throws `AppError(401)`.

### HTTP layer (`lib/http`)

- `AppError(status, code, message)`. A single `handle(fn)` wrapper for route handlers catches `AppError` and `ZodError` and returns `{ error: { code, message } }`. Unknown errors are logged server-side and return a generic 500 with no detail.
- Zod schemas: `loginBody`, `createDocumentBody`, `updateDocumentBody` (optional `title`, optional `content`, at least one), `shareBody` (`email`, `role`), and a UUID check for path params.
- CSRF: `SameSite=Lax` plus JSON-only mutation routes that reject any other content type. The import route accepts `multipart/form-data` and checks the `Origin` header against the request host.

### API behavior

| Route | Action checked | Notes |
|---|---|---|
| `POST /api/auth/login` | none | Generic failure message. Runs a dummy hash compare for unknown emails to even out timing |
| `POST /api/auth/logout` | none | Clears cookie |
| `GET /api/documents` | none | Returns `{ owned, shared }`. Shared rows include owner name and role |
| `POST /api/documents` | none | Blank document, owner from session |
| `GET /api/documents/[id]` | `view` | Includes `role` and, for owners, the share list |
| `PATCH /api/documents/[id]` | `rename` if `title` present, `edit` if `content` present | Both may be sent, each checked |
| `DELETE /api/documents/[id]` | `delete` | Cascade removes shares |
| `POST /api/documents/[id]/share` | `share` | Runs `checkShareTarget`. Unique constraint is the backstop for races |
| `DELETE /api/documents/[id]/share/[userId]` | `share` | Revoke |
| `POST /api/import` | none | Validates, converts, creates a document, returns its id |

Error mapping: unauthenticated 401, forbidden 403, hidden or missing 404, invalid input 400, oversized upload 413, duplicate share 409, unsupported file type 415.

### UI

Design system, chosen for a calm, document-focused tool:

- Palette: neutral slate surfaces with one indigo accent, text contrast of at least 4.5:1, a visible 2 px focus ring on every interactive element.
- Type: system sans stack for UI, a slightly larger line height in the editor surface.
- Layout: a header with product name, current user name, and a logout button. Content is centered at a maximum width. The editor sits in a white page-style surface with the toolbar sticky above it.
- Interaction: buttons have hover and pressed states, `cursor-pointer`, 150 ms transitions, and a 44 px minimum height for primary actions. Icon-only toolbar buttons carry `aria-label` and `aria-pressed`. Honors `prefers-reduced-motion`.
- Icons are inline SVG, not emoji, and not an icon package.
- Dialogs use the native `<dialog>` element for focus trapping and Escape handling, avoiding a dependency.
- Save status is an `aria-live="polite"` region.
- Delete uses a confirmation dialog that names the document.

Pages are server components that load data. Interactive parts (`Editor`, `ShareDialog`, `NewDocumentButton`, `UploadButton`) are client components. `Editor` is loaded with `next/dynamic` and `ssr: false`, and Tiptap is created with `immediatelyRender: false`.

## Data Models

```prisma
enum ShareRole { editor viewer }

model User {
  id           String   @id @default(uuid()) @db.Uuid
  name         String
  email        String   @unique
  passwordHash String
  createdAt    DateTime @default(now())
  documents    Document[]
  shares       DocumentShare[]
}

model Document {
  id          String   @id @default(uuid()) @db.Uuid
  title       String   @default("Untitled")
  contentJson Json
  ownerId     String   @db.Uuid
  owner       User     @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  shares      DocumentShare[]
  @@index([ownerId])
}

model DocumentShare {
  id         String    @id @default(uuid()) @db.Uuid
  documentId String    @db.Uuid
  userId     String    @db.Uuid
  role       ShareRole
  createdAt  DateTime  @default(now())
  document   Document  @relation(fields: [documentId], references: [id], onDelete: Cascade)
  user       User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@unique([documentId, userId])
  @@index([userId])
}
```

Email is lowercased at the boundary before every write and lookup. The generated Prisma client is written to a project path (`src/generated/prisma`) and ignored by git. Neon uses a pooled `DATABASE_URL` for the app and a direct `DIRECT_URL` for migrations.

Ownership lives only in `documents.owner_id`. A share row never represents the owner, and `checkShareTarget` refuses to create one.

`updatedAt` is maintained by Prisma on every update. Last write wins: there is no conflict detection, which is acceptable because real-time collaboration is out of scope. The README documents this.

Seeding (`server/db/seed.ts`) upserts the three users by email with `prisma.user.upsert`, so it is safe to run repeatedly. The demo password comes from a constant shown on the login screen.

## Correctness Properties

*A property is a characteristic that should hold across all valid executions. It is a formal statement of what the system should do, and it links the human-readable requirements to machine-verified checks.*

Property reflection: access-matrix criteria (5.7, 5.8, 5.9 and the owner rules in the build plan) collapse into one property over role and action. Status-code mapping (7.3) is the same decision function, so it folds into that property. Title validation (2.7) and validation 400 (7.1) merge into one boundary property. Session and cookie criteria (1.2, 1.7) merge into a token property.

### Property 1: Authorization matrix

*For any* role (owner, editor, viewer, or none) and any action, `authorize` allows the action exactly when the PERMISSIONS table lists it for that role. A missing role yields status 404 and a present role without the action yields status 403.

**Validates: Requirements 5.7, 5.8, 5.9, 7.3**

### Property 2: Role resolution

*For any* user, document, and share list, `resolveRole` returns `owner` when the user owns the document, the share's role when the user has a share and does not own it, and `null` otherwise. Removing the user's share from the list always changes the result to `null` for a non-owner.

**Validates: Requirements 5.4, 5.6**

### Property 3: Share target rules

*For any* owner, target lookup result, and existing share list, `checkShareTarget` returns `unknown_user` when the target is missing, `self` when the target is the owner, `already_shared` when the target appears in the existing shares, and `null` otherwise. Each rejection is distinct.

**Validates: Requirements 5.2**

### Property 4: Session token integrity

*For any* payload, a token produced by `signToken` verifies and returns the same payload before expiry. *For any* single-character change to the token, or any token signed with a different secret, verification fails. An expired token fails verification.

**Validates: Requirements 1.2, 1.7**

### Property 5: Password hashing round trip

*For any* password, `verifyPassword(password, hashPassword(password))` is true, and verification of any different password is false. The stored hash never equals the password.

**Validates: Requirements 1.7**

### Property 6: Content round trip

*For any* valid content document, parsing it with the content schema returns an equal value, and serializing then loading it through the database layer returns an equal value. *For any* value that is not a valid document (including a string of HTML), parsing fails.

**Validates: Requirements 3.3, 3.4**

### Property 7: Input validation at the boundary

*For any* request body that violates its schema, including empty, whitespace-only, or over-200-character titles, the API schema rejects it with status 400 and the standard error shape. *For any* title of 1 to 200 characters that is not only whitespace, the schema accepts it after trimming.

**Validates: Requirements 2.7, 7.1, 7.2**

### Property 8: Single-flight save queue

*For any* sequence of `push` calls and send resolutions, at most one send is in flight at any time, and when the queue is idle the last value the server received equals the last value pushed. A burst of pushes less than 800 ms apart produces one send.

**Validates: Requirements 4.1, 4.3**

### Property 9: Failed save retains content

*For any* sequence in which a send fails, the status is `error`, the latest pushed value is retained, and `retry` sends that latest value.

**Validates: Requirements 4.4**

### Property 10: Upload validation

*For any* file name and size, `validateUpload` accepts only names ending in `.txt` or `.md` (case-insensitive) with size at most 1 MB. Every other input is rejected with a reason, and the title derived from an accepted name equals the name without its extension.

**Validates: Requirements 6.5, 6.6**

### Property 11: Plain-text import preserves paragraphs

*For any* text, `textToContent` produces one paragraph per non-empty blank-line-separated block, in order, and the result passes the content schema.

**Validates: Requirements 6.2**

### Property 12: Markdown import is sanitized

*For any* Markdown input, including inputs containing raw HTML, `script` elements, event-handler attributes, and `javascript:` links, the converted content passes the content schema and the intermediate HTML contains no tag outside the allowlist and no attribute other than those the allowlist permits.

**Validates: Requirements 6.3, 6.4**

### Property 13: Error shape and secrecy

*For any* thrown `AppError`, `ZodError`, or unknown error, the handler returns the standard `{ error: { code, message } }` shape, and for unknown errors the message is generic and contains no stack text.

**Validates: Requirements 7.2, 7.4**

### Property 14: Login failure is uniform

*For any* email and password that do not authenticate, whether or not the email exists, the login handler returns the same status and message.

**Validates: Requirements 1.3**

## Error Handling

- **Auth and access:** 401 for no session, 403 for a role lacking the action, 404 for no access.
- **Validation:** Zod errors become 400 with the first issue's path and message.
- **Uploads:** wrong type 415, over 1 MB 413. The size is checked from `Content-Length` before reading the body and again on the file. Malformed Markdown never errors, because Markdown has no invalid input. A conversion that yields an invalid document returns 422.
- **Save failures in the UI:** status `Could not save`, a Retry button, and the editor content stays in place. `beforeunload` warns while unsaved.
- **Database errors:** unique-violation on shares maps to 409. Anything else becomes a generic 500 and is logged.
- **Pages:** `error.tsx` and `not-found.tsx` show friendly messages with a link back to the dashboard. `loading.tsx` shows a skeleton.
- **Concurrent edits:** last write wins, documented as a tradeoff.

## Testing Strategy

Vitest covers the pure modules with property-based checks using `fast-check` (dev dependency), each running at least 100 iterations. Each property test carries a tag comment of the form `Feature: docshare-app, Property N: <title>`. Example-based tests cover the specific cases the assignment names:

- `access.test.ts`: Properties 1 and 2, plus the named scenarios (owner, shared editor, unshared user, duplicate share).
- `share.test.ts`: Property 3.
- `session.test.ts`, `password.test.ts`: Properties 4 and 5.
- `content.test.ts`: Properties 6 and 7 (content portion).
- `schemas.test.ts`: Property 7.
- `save-queue.test.ts`: Properties 8 and 9 with fake timers.
- `import.test.ts`: Properties 10, 11, 12.
- `errors.test.ts`: Property 13. Login uniformity (Property 14) is tested on the login handler with a stub user lookup.

Playwright runs one end-to-end test per Requirement 9.2 against a test database that is reset and seeded before the run. It types with `keyboard.type` and keyboard shortcuts, waits for the `Saved` status, reloads, and asserts content. A second context logs in as Bob. UI-only criteria (toolbar active state, layout at 1280 px, loading states) are verified by the end-to-end test and a manual check recorded in the README.

Verification gate for every implementation phase: `tsc --noEmit`, `eslint`, and `vitest run` must pass. Comments in code are limited to non-obvious constraints, and no comment may restate the code.

## Environment and Deployment

Environment variables: `DATABASE_URL` (Neon pooled), `DIRECT_URL` (Neon direct, for migrations), `SESSION_SECRET`. Scripts: `dev`, `build` (runs `prisma generate` first), `typecheck`, `lint`, `test`, `test:e2e`, `db:migrate`, `db:seed`. Deploy to Vercel with the Neon integration. Migrations (`prisma migrate deploy`) and seed run from a local machine against the hosted database, and the process is documented in the README.
