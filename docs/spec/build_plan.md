# Full Stack Product Engineer Assignment — Build Plan

Build the assignment as one polished golden path: login → create/edit a rich-text document → autosave → reload → share with another seeded user → upload a `.txt` or `.md` file into a new document. Treat real-time collaboration, comments, and version history as explicitly out of scope.

## Recommended Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js App Router + TypeScript | One codebase for UI and API routes; straightforward Vercel deployment |
| Editor | Tiptap | Headless editor with the exact formatting controls required; React bindings are mature |
| Styling | Tailwind CSS + shadcn/ui | Fast, coherent UI without spending hours on component design |
| Database | Postgres on Neon or Supabase | Free-tier hosting that works with serverless deployment |
| ORM | Drizzle or Prisma | Typed schema and migrations; pick one and do not switch mid-build |
| Auth | Seeded email/password accounts with signed HTTP-only cookies | Demonstrates ownership without OAuth setup overhead |
| File import | `.txt` and `.md` first; `.docx` only if time remains | Text and Markdown parsing are reliable within the timebox |
| Testing | Vitest for permission logic; Playwright for one end-to-end flow | Playwright can drive a `contenteditable` editor and assert saved content |
| Deployment | Vercel + hosted Postgres | Reviewers get a live URL without paying for anything |

Tiptap is a good fit because it is headless: you enable only bold, italic, underline, headings, and lists instead of importing an entire document suite. That keeps both the UI and the dependency surface small.

## Priority Ladder

| Priority | Features | Rule |
|---|---|---|
| P0 — must work end to end | Login, document list, create, rename, edit, format, autosave, reopen, owner/editor sharing, `.txt` and `.md` import | Do not move on until each item works after a refresh |
| P1 — add if core is stable | Viewer role, `.docx` import, delete document, revoke share, Markdown export | Only after deployment succeeds |
| P2 — explicitly cut | Real-time cursors, comments, suggestions, version history, PDF export, image upload, OAuth, granular permissions | Mention these as deliberate tradeoffs in the video and README |

The strongest submission is not the one with the most features. It is the one where a reviewer can complete the full workflow without instructions and without encountering a broken state.

## Product Behavior

Define these rules before asking an LLM to write code:

- A user can own many documents.
- A document has exactly one owner.
- The owner can rename, edit, share, and delete.
- A shared editor can open and edit content but cannot share or delete.
- A shared viewer, if implemented, can only read.
- The dashboard shows two clearly labeled sections: **My documents** and **Shared with me**.
- Shared documents display the owner’s name and the current user’s role.
- Only `.txt`, `.md`, and optionally `.docx` files are accepted; state the limit in the upload UI.
- Uploading a file creates a new editable document named after the file.
- Autosave runs after roughly 800 ms of inactivity and shows `Saving…`, `Saved`, or `Could not save`.

## Data Model

Use four tables or fewer:

```text
User
- id
- name
- email (unique)
- passwordHash
- createdAt

Document
- id
- title
- contentJson (JSONB)
- ownerId -> User.id
- createdAt
- updatedAt

DocumentShare
- id
- documentId -> Document.id
- userId -> User.id
- role: "editor" | "viewer"
- createdAt
- unique(documentId, userId)
```

Store Tiptap’s JSON document rather than raw HTML. JSON preserves the editor structure, avoids most HTML-sanitization problems, and makes permissions and rendering more predictable. If you need a plain-text preview, derive it rather than storing a second editable copy.

Seed three accounts, for example `alice@example.com`, `bob@example.com`, and `carol@example.com`, all with a documented demo password. Show the credentials on the login screen so reviewers do not need to read the README first.

## API Surface

Keep the API small and authorization-heavy:

| Route | Purpose |
|---|---|
| `POST /api/auth/login` | Validate seeded credentials and set a session cookie |
| `POST /api/auth/logout` | Clear the session |
| `GET /api/documents` | Return owned and shared documents for the current user |
| `POST /api/documents` | Create a blank document |
| `GET /api/documents/[id]` | Return a document only if the user owns it or has a share |
| `PATCH /api/documents/[id]` | Rename or update content with permission checks |
| `DELETE /api/documents/[id]` | Owner only |
| `POST /api/documents/[id]/share` | Owner grants access by email |
| `DELETE /api/documents/[id]/share/[userId]` | Owner revokes access |
| `POST /api/import` | Validate and convert an uploaded file into a new document |

Every mutation must resolve the current user on the server. Never trust an `ownerId`, `userId`, or role sent from the browser.

## Build Sequence for the LLM

Give the LLM one phase at a time. After each phase, require it to run type-checking, linting, and the relevant tests before continuing.

### Phase 0 — Project Brief and Guardrails

Create `PROJECT_SPEC.md` containing the assignment requirements, the P0/P1/P2 table, the data model, route list, permission rules, and the demo accounts.

Tell the LLM:

> Implement only the current phase. Do not add real-time collaboration, comments, version history, OAuth, or additional libraries without asking. Preserve the permission rules in `PROJECT_SPEC.md`. After each change, list files modified and any assumptions.

Acceptance: the spec exists and the LLM has a single source of truth.

### Phase 1 — Scaffold and Database

Set up Next.js, TypeScript, Tailwind, the database connection, schema, migrations, and seed script. Create the login page and session helper.

Acceptance:

- The app runs locally with one documented command.
- Migrations create all tables.
- Seeding creates three users.
- Login sets a cookie; logout clears it.
- Protected routes redirect unauthenticated users to `/login`.

Do not build the editor yet.

### Phase 2 — Document CRUD and Dashboard

Build the dashboard, create-document action, rename action, and document detail shell. Add empty states and basic error messages.

Acceptance:

- A user can create a document and see it under **My documents**.
- Renaming persists after refresh.
- Another seeded user cannot open the document by guessing its URL.
- The dashboard distinguishes owned and shared documents, even if the shared section is initially empty.

### Phase 3 — Rich-Text Editor

Integrate Tiptap with only the required extensions: bold, italic, underline, headings, bulleted list, and ordered list. Add a compact toolbar with active-state styling. Render the editor client-side to avoid server-rendering problems.

Acceptance:

- All six formatting actions work.
- Toolbar buttons show whether formatting is active.
- Content survives a save and reload.
- Headings and lists retain their structure.
- The editor is usable on a laptop screen without layout breakage.

Tiptap’s React integration and headless model make this phase mostly a matter of composing extensions and toolbar controls rather than building editor behavior from scratch.

### Phase 4 — Autosave and Save States

Implement debounced autosave with a visible status indicator. Guard against overlapping saves: keep a single in-flight save and queue the latest content rather than firing parallel writes.

Acceptance:

- Typing then waiting saves automatically.
- Refreshing immediately after `Saved` restores the latest content.
- A failed save shows a retryable error.
- Navigating away does not silently discard the last edit.

This is the highest-risk frontend behavior. Test it manually before adding sharing.

### Phase 5 — Sharing

Build the share dialog, email lookup, role selection, share list, and revoke action. Enforce permissions in a shared server-side helper used by every document route.

Acceptance:

- Alice shares a document with Bob as editor.
- Bob sees it under **Shared with me**, with Alice listed as owner.
- Bob can edit it.
- Bob cannot share or delete it.
- Carol cannot access it at all.
- Sharing with an unknown email, yourself, or an already-shared user produces a clear message.

### Phase 6 — File Import

Accept `.txt` and `.md`, enforce a small size limit such as 1 MB, and convert the file into a new document. For Markdown, convert to HTML, sanitize it, and load it into Tiptap. For plain text, preserve paragraph breaks.

Acceptance:

- Uploading a `.md` file creates a formatted document with headings and lists where supported.
- Uploading a `.txt` file creates a readable document.
- Unsupported types and oversized files are rejected in the UI and API.
- The original filename becomes the document title.

Only add `.docx` after the deployed golden path works. If you add it, use a converter and clearly document that complex formatting may be simplified.

### Phase 7 — Hardening and Polish

Add validation with Zod, consistent API error shapes, loading states, empty states, 403/404 handling, and confirmation before deletion. Add a simple app header with the current user and logout.

Acceptance:

- Invalid requests return useful status codes and messages.
- Every destructive action requires confirmation.
- A shared viewer, if implemented, cannot edit.
- No page displays a raw stack trace.

### Phase 8 — Automated Tests

Write one meaningful unit test suite and one end-to-end test.

Unit tests:

- Owner can view and edit.
- Shared editor can view and edit but cannot share or delete.
- Unshared user cannot view or edit.
- Duplicate shares are rejected.

End-to-end test:

1. Log in as Alice.
2. Create a document.
3. Type content, apply bold and a heading.
4. Wait for `Saved`.
5. Reload and assert the content remains.
6. Share with Bob.
7. Log in as Bob and open the document from **Shared with me**.

Playwright can click into the editor, type, and assert the resulting content; avoid `fill()` on `contenteditable` elements.

### Phase 9 — Deploy Early

Deploy before the final documentation pass. Create the hosted Postgres database, run migrations, seed production users, set environment variables, and test the full flow in an incognito browser.

Acceptance:

- The live URL works without local setup.
- Demo credentials are visible.
- Documents persist across redeploys.
- Sharing works between two browser sessions.
- Upload works in production, not only locally.

If deployment fails, fix it before adding any P1 feature. A working local app with no live URL misses a core evaluation criterion.

### Phase 10 — Documentation and Video

Write the required deliverables:

- `README.md`: setup, environment variables, migration and seed commands, demo accounts, supported file types, deployment notes.
- `ARCHITECTURE.md`: stack choice, data model, permission model, autosave approach, tradeoffs.
- `AI_WORKFLOW.md`: tools used, where AI helped, what you rejected or rewrote, and how you verified correctness.
- `SUBMISSION.md`: exact inventory of every file and link.
- `video-url.txt`: unlisted Loom or YouTube link.
- Screenshots or a short GIF of the login and editor screens.

## Timebox Plan

| Time | Work |
|---|---|
| 0:00–0:30 | Scaffold, database schema, seed users, login |
| 0:30–1:15 | Dashboard and document CRUD |
| 1:15–2:15 | Tiptap editor and formatting toolbar |
| 2:15–2:45 | Autosave and save-status handling |
| 2:45–3:30 | Sharing and permission enforcement |
| 3:30–4:00 | Text/Markdown import and validation |
| 4:00–4:30 | Tests, error states, deployment |
| 4:30–5:00 | README, architecture note, AI workflow note |
| 5:00–5:30 | Walkthrough video and final submission check |

Stop adding features at the five-hour mark. Spend the remaining time on deployment verification, documentation, and the video.

## AI Workflow Rules

Use AI aggressively for scaffolding, repetitive CRUD, test generation, and documentation drafts, but keep judgment in four places:

- **Scope:** reject any suggestion that adds real-time collaboration or a complex auth provider.
- **Authorization:** personally review every server route that reads or mutates a document.
- **Data model:** do not let the LLM store formatted content as unsanitized HTML or duplicate ownership fields.
- **UX:** manually test the create → edit → save → refresh → share path after every major phase.

A useful AI workflow note can say something like: “AI generated the initial schema, route handlers, toolbar markup, and test scaffolding. I rewrote the permission helper, replaced a client-side ownership check with a server-side check, rejected a real-time collaboration suggestion, and manually verified autosave behavior across refreshes.”

## Video Outline

Keep the walkthrough under five minutes:

1. Show the login screen and demo accounts.
2. Create a document, rename it, and demonstrate every formatting control.
3. Refresh the page to prove persistence.
4. Share with a second user and show the owned/shared distinction.
5. Upload a Markdown file and edit the imported document.
6. State what you cut: real-time collaboration, comments, version history, and rich permissions.
7. Explain one implementation decision, such as JSON storage or server-side authorization.
8. Close with how AI helped and what you changed or rejected.

The best submission will feel like a small, finished product rather than a broad prototype. Protect the golden path, deploy early, and let the documentation make your tradeoffs visible.
