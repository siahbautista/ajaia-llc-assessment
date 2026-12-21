# AI workflow

Sections marked **TODO** hold things I cannot confirm from the repository. The author should fill them in or delete them.

## Tools

- **Kiro**, using its spec-driven workflow. The spec is in `docs/spec/`: [`requirements.md`](docs/spec/requirements.md), [`design.md`](docs/spec/design.md), [`tasks.md`](docs/spec/tasks.md). Work went task by task through `tasks.md`, with checkpoints after the domain core, the editor, and the full build.
- **Sub-agents.** Kiro's orchestrator handed individual tasks to sub-agents that implemented one task each and reported back.
- **Skills** available in the workspace under `.agents/skills/`: `codebase-design`, `grill-me`, and `ui-ux-pro-max`. TODO: state which of these were actually used and for what (for example, the UI design tokens in `src/app/globals.css`, or the module boundaries).
- A written build plan, [`docs/spec/build_plan.md`](docs/spec/build_plan.md), set the scope and the four places where judgment stays with the author: scope, authorization, data model, UX.
- TODO: list any other model or tool used (chat assistants, code review tools, model names and versions).

## Where AI helped

- Scaffolding the Next.js project, the Prisma schema, the first migration, and the seed.
- Route handlers and the Zod schemas.
- The Tiptap toolbar and the UI primitives.
- The test suite: fast-check generators and properties for the pure modules, and the Playwright flow.
- The HTML-to-Tiptap-JSON converter in `src/lib/domain/import.ts`, which I chose over a DOM-based converter so the server needs no DOM shim.
- First drafts of the documentation. I checked each command and file name against `package.json` and the repo.

## Problems found and fixed during the build

These are the cases I was told about. The code and tests below are the evidence in the repo. TODO: add the dates, commits, and how each was noticed, because git history for this work is not committed yet.

1. **Ordered-list attrs rejected by the content schema, which blocked autosave.** Tiptap emits `attrs` on an ordered list (`start`, and `type`). The first strict schema did not allow them, so any document containing a numbered list failed validation on save and the status showed `Could not save`. The schema in `src/lib/domain/content.ts` now accepts `attrs: { start?: int, type?: "1" | "a" | "A" | "i" | "I" | null }`. The test "accepts the ordered list attrs Tiptap emits" in `tests/unit/content.test.ts` covers it and also checks that an unknown style is rejected.
2. **Session signature malleability in the last base64url character.** A property test that changes one character of the token found a token that still verified. The last character of a base64url string can carry unused bits, so two different strings decode to the same bytes. `verifyToken` in `src/server/auth/token.ts` now requires the decoded signature to re-encode to the exact string given (`given.toString("base64url") !== mac`) before it compares bytes. The property "rejects any single-character change" in `tests/unit/session.test.ts` guards it. TODO: confirm the counterexample fast-check reported.
3. **A hidden document returned 200 where 404 was expected, because of streaming.** On the document page, calling `notFound()` after the response has started streaming can leave the HTTP status at 200 while the page body shows the not-found view. The page in `src/app/(app)/documents/[id]/page.tsx` loads and authorizes before rendering and calls `notFound()` for both 403 and 404 results. TODO: describe exactly what was observed (which route, which status, how the fix changed it), because the repo does not show the earlier behaviour. The API route returns a true 404 through `handle`.
4. **Edits lost on `pagehide`.** Closing or navigating away right after typing dropped the last edit, because the 800 ms debounce had not fired. `src/components/editor/use-document-save.ts` now flushes the queue on `visibilitychange` (hidden), `pagehide`, and unmount, and sends the request with `keepalive` (see `src/lib/client/api.ts`). A `beforeunload` prompt covers the `saving` and `error` states. This is best effort and is not covered by an automated test. TODO: note how the loss was reproduced.

## What I rejected or scoped out

- Real-time collaboration, comments, version history, rich permissions, PDF export, image upload, OAuth, and `.docx` import. The build plan names the first four as out of scope. The rest were cut for time.
- Storing documents as HTML. Content is validated Tiptap JSON.
- An auth library. Sessions and password hashing use `node:crypto`.
- A component library such as shadcn. The UI uses a dozen hand-written components.
- Hand-rolling a Markdown parser or a sanitizer. `marked` and `sanitize-html` are used instead.
- `@tiptap/html` for server conversion. TODO: confirm this was tried and rejected, or that it was never needed. The design allowed either path.
- Permission checks in the client or the UI only. Every document route and page goes through `loadAuthorized`.
- TODO: list any other AI suggestion you declined, with the reason.

## How correctness was verified

- **Property tests** (fast-check, Vitest, `npm test`): 10 files, 73 tests at the time of writing. They cover the authorization matrix and role resolution, share target rules, content schema round trips, request schemas, error shape, session tokens, password hashing, uniform login failure, the save queue (single flight, retry, burst of pushes), upload validation, plain-text import, and Markdown sanitizing. Each carries a `Feature: docshare-app, Property N` tag that maps to `design.md`.
- **End-to-end test** (Playwright, `npm run test:e2e`): login, create, keyboard typing, toolbar and shortcut formatting, wait for `Saved`, reload, share with Bob, Bob opens it from **Shared with me**, and a Markdown import. No `fill()` on the editor.
- **Static checks:** `npm run typecheck` and `npm run lint`.
- **curl** against the API for status codes and error shapes. TODO: list the requests you ran and the results.
- **Headless browser checks** for rendering, the save status, and the flush on page close. TODO: say which tool and what you looked at.
- **Manual checks** after each phase, as the build plan requires: create, edit, save, refresh, share. TODO: state whether this was done on the deployed site.

## Limits of this account

I wrote this from the code, the spec, and the tests. Test outcomes above are from running `npm test` for this document. I did not run the Playwright suite, curl checks, or browser checks while writing it.
