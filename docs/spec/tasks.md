# Implementation Plan: DocShare

## Overview

Build in the order of the build plan: scaffold and data, pure domain logic, auth, document API and dashboard, editor with autosave, sharing, import, hardening, tests, deploy, docs. The project lives in `ajaia-llc-assessment/` with source in `src/`. Each phase ends with `tsc --noEmit`, `eslint`, and `vitest run` passing. Keep dependencies to the list in the design. No comments that restate code.

## Tasks

- [x] 1. Scaffold project and database
  - [x] 1.1 Create `ajaia-llc-assessment/` with latest Next.js (App Router, TypeScript strict, `src/` directory, Tailwind v4, ESLint)
    - Add scripts `typecheck`, `test`, `test:e2e`, `db:migrate`, `db:seed`; `build` runs `prisma generate` first
    - Add `.env.example` with `DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET`; add `.nvmrc`
    - _Requirements: 8.4, 11.1_
  - [x] 1.2 Add Prisma schema, config, and first migration
    - Models `User`, `Document`, `DocumentShare` and enum `ShareRole` as in the design; generated client to `src/generated/prisma`
    - Add `src/server/db/client.ts` singleton using `@prisma/adapter-pg`
    - _Requirements: 8.1, 8.2_
  - [x] 1.3 Write the idempotent seed in `prisma/seed.ts`
    - Upsert alice, bob, carol with scrypt hashes and the documented demo password
    - _Requirements: 8.3_

- [x] 2. Domain core (pure modules)
  - [x] 2.1 Implement `src/lib/domain/access.ts` (`PERMISSIONS`, `resolveRole`, `authorize`)
    - _Requirements: 5.5, 5.7, 5.8, 5.9_
  - [x] 2.2 Write property tests for access
    - **Property 1: Authorization matrix**
    - **Property 2: Role resolution**
    - Include named scenarios: owner, shared editor, unshared user
    - **Validates: Requirements 5.4, 5.6, 5.7, 5.8, 5.9, 7.3, 9.1**
  - [x] 2.3 Implement `src/lib/domain/share.ts` (`checkShareTarget`)
    - _Requirements: 5.2_
  - [x] 2.4 Write property test for share target rules
    - **Property 3: Share target rules**
    - Include the duplicate-share rejection scenario
    - **Validates: Requirements 5.2, 9.1**
  - [x] 2.5 Implement `src/lib/domain/content.ts` (Zod Tiptap schema, empty document, size cap)
    - _Requirements: 3.3_
  - [x] 2.6 Write property test for content schema
    - **Property 6: Content round trip**
    - **Validates: Requirements 3.3, 3.4**
  - [x] 2.7 Implement `src/lib/http/errors.ts` and `src/lib/http/schemas.ts` (`AppError`, `handle` wrapper, request schemas)
    - _Requirements: 2.7, 7.1, 7.2, 7.3, 7.4_
  - [x] 2.8 Write property tests for schemas and error handling
    - **Property 7: Input validation at the boundary**
    - **Property 13: Error shape and secrecy**
    - **Validates: Requirements 2.7, 7.1, 7.2, 7.4**

- [x] 3. Authentication
  - [x] 3.1 Implement `src/server/auth/password.ts` and `session.ts` using `node:crypto`
    - scrypt with salt and `timingSafeEqual`; HMAC-signed token with expiry; `getSessionUser`, `requireUser`, `requireUserApi`
    - _Requirements: 1.2, 1.7, 11.2_
  - [x] 3.2 Write property tests for session and password
    - **Property 4: Session token integrity**
    - **Property 5: Password hashing round trip**
    - **Validates: Requirements 1.2, 1.7**
  - [x] 3.3 Implement `POST /api/auth/login` and `POST /api/auth/logout`
    - Generic failure message, dummy hash compare for unknown emails, cookie flags per design
    - _Requirements: 1.2, 1.3, 1.4_
  - [x] 3.4 Write property test for uniform login failure
    - **Property 14: Login failure is uniform**
    - **Validates: Requirements 1.3**
  - [x] 3.5 Build the login page with demo credentials shown, and route protection
    - Redirect unauthenticated page requests to `/login`; protected API routes return 401
    - _Requirements: 1.1, 1.5, 1.6_

- [x] 4. Checkpoint
  - Ensure typecheck, lint, and tests pass; run migrate and seed locally; verify login and logout manually. Ask the user if questions arise.

- [x] 5. UI foundation and dashboard
  - [x] 5.1 Set up design tokens in `globals.css` and the `components/ui` primitives (Button, Input, Dialog on native `<dialog>`, Badge, Spinner)
    - Slate neutrals with one indigo accent, 2 px focus ring, 44 px primary targets, reduced-motion support
    - _Requirements: 11.5_
  - [x] 5.2 Build the authenticated layout with header (user name, logout)
    - _Requirements: 1.8_
  - [x] 5.3 Implement document queries and commands in `src/server/documents`, each calling `resolveRole` and `authorize`
    - _Requirements: 5.5, 5.6_
  - [x] 5.4 Implement `GET` and `POST /api/documents`, and `GET`, `PATCH`, `DELETE /api/documents/[id]`
    - PATCH checks `rename` for title and `edit` for content
    - _Requirements: 2.4, 2.5, 2.6, 5.7, 5.9_
  - [x] 5.5 Build the dashboard: **My documents** and **Shared with me** sections, owner name and role on shared rows, empty states, new-document button, rename, delete with confirmation dialog, `loading.tsx`, `error.tsx`, `not-found.tsx`
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 7.5_

- [x] 6. Rich-text editor
  - [x] 6.1 Build the `Editor` client component with Tiptap and starter kit (bold, italic, underline, h1 to h3, bullet list, ordered list only), loaded with `next/dynamic` `ssr: false` and `immediatelyRender: false`
    - _Requirements: 3.1, 3.5_
  - [x] 6.2 Build the `Toolbar` with `aria-pressed` active states, and read-only rendering without toolbar for viewers
    - _Requirements: 3.2, 3.6, 3.7_
  - [x] 6.3 Build the document page that loads content by role and renders the editor and title input
    - _Requirements: 3.4_

- [x] 7. Autosave
  - [x] 7.1 Implement `src/lib/domain/save-queue.ts` (800 ms debounce, single in-flight, latest-wins, retry, flush)
    - _Requirements: 4.1, 4.3, 4.4_
  - [x] 7.2 Write property tests for the save queue with fake timers
    - **Property 8: Single-flight save queue**
    - **Property 9: Failed save retains content**
    - **Validates: Requirements 4.1, 4.3, 4.4**
  - [x] 7.3 Wire the queue into the editor and title input
    - `SaveStatus` live region with `Saving…`, `Saved`, `Could not save` and a retry button; flush on `visibilitychange` and `pagehide`; `beforeunload` warning while unsaved
    - _Requirements: 4.2, 4.4, 4.5, 4.6, 4.7_

- [x] 8. Checkpoint
  - Ensure all tests pass. Manually verify create, format, autosave, refresh, and failed-save retry before moving on. Ask the user if questions arise.

- [x] 9. Sharing
  - [x] 9.1 Implement `POST /api/documents/[id]/share` and `DELETE /api/documents/[id]/share/[userId]`
    - Use `checkShareTarget`; map unique violation to 409; owner-only via `authorize(..., "share")`
    - _Requirements: 5.1, 5.2, 5.3, 5.4_
  - [x] 9.2 Build `ShareDialog` with email input, role select, share list, and revoke
    - Distinct messages for unknown email, self, and already shared
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [x] 10. File import
  - [x] 10.1 Implement `src/lib/domain/import.ts` (`validateUpload`, `titleFromFilename`, `textToContent`, `markdownToHtml` with `marked` and `sanitize-html` allowlist, HTML to content conversion)
    - Confirm the `@tiptap/html` server conversion works without a DOM shim; otherwise convert in the browser and validate on the server
    - _Requirements: 6.2, 6.3, 6.4, 6.5, 6.6_
  - [x] 10.2 Write property tests for import
    - **Property 10: Upload validation**
    - **Property 11: Plain-text import preserves paragraphs**
    - **Property 12: Markdown import is sanitized**
    - **Validates: Requirements 6.2, 6.3, 6.4, 6.5, 6.6**
  - [x] 10.3 Implement `POST /api/import` and the `UploadButton` UI
    - Origin check, 1 MB limit with 413, 415 for bad types, state limits in the UI, open the new document on success
    - _Requirements: 6.1, 6.6, 6.7_

- [x] 11. Hardening and polish
  - Review every route for the 401, 403, 404, 400 mapping and the single error shape; confirm no raw errors reach pages; add loading and empty states where missing; run a self-review for comments that restate code and unused dependencies
  - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 11.3, 11.4_

- [x] 12. End-to-end test
  - [x] 12.1 Configure Playwright with a reset-and-seed step against a test database
    - _Requirements: 9.2_
  - [x] 12.2 Write the golden-path test
    - Alice logs in, creates a document, types with the keyboard, applies bold and a heading, waits for `Saved`, reloads and asserts content, shares with Bob, Bob logs in and opens it from **Shared with me**; no `fill()` on the editor
    - _Requirements: 9.2, 9.3_

- [x] 13. Checkpoint
  - Ensure typecheck, lint, unit tests, and the end-to-end test all pass. Ask the user if questions arise.

- [x] 14. Deployment and documentation
  - [x] 14.1 Prepare Vercel deployment with Neon
    - Document env vars, `prisma migrate deploy`, and seed; the user performs the actual hosted deploy because it needs their accounts
    - _Requirements: 10.1, 10.2_
  - [x] 14.2 Write `README.md`, `ARCHITECTURE.md`, `AI_WORKFLOW.md`, `SUBMISSION.md`, and a `video-url.txt` placeholder
    - Include setup, demo accounts, supported file types, and the cut features as tradeoffs
    - _Requirements: 10.3, 10.4_
