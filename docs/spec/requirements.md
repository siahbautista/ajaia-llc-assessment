# Requirements Document

## Introduction

DocShare is a small full-stack document editor built for a Product Engineer assessment. It delivers one polished golden path: log in, create and edit a rich-text document, autosave, reload, share with another seeded user, and import a `.txt` or `.md` file as a new document.

Real-time collaboration, comments, suggestions, version history, PDF export, image upload, OAuth, and granular permissions are out of scope. They are deliberate tradeoffs to be documented in the README and the walkthrough video.

The app is built with the latest Next.js (App Router, TypeScript) and Tailwind CSS, with a deliberately small dependency set. The project lives in its own folder under the workspace root, with source code in `src/`.

## Glossary

- **App**: the DocShare web application.
- **Owner**: the user in `Document.ownerId`. Each document has exactly one owner.
- **Editor_Role**: a share role that allows reading and editing content.
- **Viewer_Role**: a share role that allows reading only.
- **Access_Resolver**: the single server-side module that maps (user, document) to an effective role of `owner`, `editor`, `viewer`, or none.
- **Autosave**: debounced background persistence of editor content.
- **Seeded_Users**: `alice@example.com`, `bob@example.com`, `carol@example.com`, each with the documented demo password.

## Requirements

### Requirement 1: Authentication

**User Story:** As a reviewer, I want to log in with visible demo credentials, so that I can use the app without reading the README.

#### Acceptance Criteria

1. THE App SHALL display the Seeded_Users emails and the demo password on the login screen.
2. WHEN a user submits a valid email and password, THE App SHALL set a signed, HTTP-only session cookie and redirect to the dashboard.
3. WHEN a user submits invalid credentials, THE App SHALL show a single generic error message that does not reveal whether the email exists.
4. WHEN a user logs out, THE App SHALL clear the session cookie and redirect to `/login`.
5. WHEN an unauthenticated request targets a protected page, THE App SHALL redirect to `/login`.
6. WHEN an unauthenticated request targets a protected API route, THE App SHALL respond with 401.
7. THE App SHALL store only password hashes and SHALL reject session cookies whose signature does not verify.
8. THE App SHALL show the current user's name and a logout control in a persistent header on authenticated pages.

### Requirement 2: Dashboard and document lifecycle

**User Story:** As a user, I want to see, create, rename, and delete my documents, so that I can manage my work.

#### Acceptance Criteria

1. THE App SHALL show two labeled sections on the dashboard: **My documents** and **Shared with me**.
2. THE App SHALL show, for each document under **Shared with me**, the owner's name and the current user's role.
3. WHEN a section has no documents, THE App SHALL show an empty state that explains what belongs there.
4. WHEN a user creates a document, THE App SHALL create a blank document owned by that user and open it.
5. WHEN the Owner renames a document, THE App SHALL persist the new title and show it after a refresh.
6. WHEN the Owner deletes a document, THE App SHALL ask for confirmation first and, once confirmed, remove the document and all its shares.
7. THE App SHALL reject an empty or whitespace-only title and SHALL limit titles to 200 characters.

### Requirement 3: Rich-text editing

**User Story:** As an editor, I want basic formatting controls, so that I can write structured documents.

#### Acceptance Criteria

1. THE App SHALL provide bold, italic, underline, headings, bulleted list, and ordered list formatting in the editor.
2. THE App SHALL show a toolbar whose buttons indicate whether each format is active at the cursor.
3. THE App SHALL store document content as Tiptap JSON and SHALL NOT store content as HTML.
4. WHEN a document is reopened, THE App SHALL restore headings, lists, and inline formatting exactly as saved.
5. THE App SHALL render the editor on the client only, and SHALL NOT produce a hydration error on load.
6. THE App SHALL make the editor usable at a 1280 px wide viewport without layout breakage.
7. WHERE the current user has the Viewer_Role, THE App SHALL render the document read-only without a toolbar.

### Requirement 4: Autosave

**User Story:** As an editor, I want my changes saved automatically, so that I never lose work.

#### Acceptance Criteria

1. WHEN the content changes and 800 ms pass with no further changes, THE App SHALL save the content to the server.
2. THE App SHALL show a save status of `Saving…`, `Saved`, or `Could not save`.
3. WHILE a save is in flight, THE App SHALL NOT start a second save and SHALL queue only the latest content to send after the first completes.
4. IF a save fails, THEN THE App SHALL show `Could not save` with a retry action and SHALL keep the unsaved content in the editor.
5. WHEN the user refreshes after the status shows `Saved`, THE App SHALL restore the latest content.
6. WHEN the user navigates away or closes the tab with unsaved changes, THE App SHALL attempt to flush the pending save or warn the user.
7. WHEN the Owner edits the title in the editor view, THE App SHALL save it through the same status indicator.

### Requirement 5: Sharing and permissions

**User Story:** As an owner, I want to share a document with another user by email, so that they can collaborate on it.

#### Acceptance Criteria

1. WHEN the Owner submits an email and a role, THE App SHALL create a share for the matching user.
2. IF the email matches no user, is the Owner's own email, or is already shared on that document, THEN THE App SHALL reject the request with a distinct, clear message for each case.
3. THE App SHALL show the Owner a list of current shares with role and a revoke control.
4. WHEN the Owner revokes a share, THE App SHALL remove access immediately.
5. THE Access_Resolver SHALL be the only code that decides document permissions, and every document route and page SHALL call it.
6. THE App SHALL derive the acting user only from the session and SHALL ignore any owner, user, or role identifiers sent for that purpose by the browser.
7. WHERE the user is an Editor_Role holder, THE App SHALL allow viewing and editing content and SHALL deny renaming, sharing, and deleting with 403.
8. WHERE the user is a Viewer_Role holder, THE App SHALL allow viewing only.
9. WHEN a user with no access requests a document by ID, THE App SHALL respond as not found, so that document existence is not revealed.

### Requirement 6: File import

**User Story:** As a user, I want to upload a text or Markdown file, so that it becomes a new editable document.

#### Acceptance Criteria

1. THE App SHALL state the accepted types (`.txt`, `.md`) and the 1 MB size limit in the upload UI.
2. WHEN a `.txt` file is uploaded, THE App SHALL create a new document that preserves paragraph breaks.
3. WHEN a `.md` file is uploaded, THE App SHALL create a new document with headings, lists, bold, and italic converted to editor structure.
4. THE App SHALL sanitize converted Markdown so that no script or unsafe markup reaches stored content.
5. THE App SHALL name the new document after the file name without its extension.
6. IF the file type is unsupported or the file exceeds 1 MB, THEN THE App SHALL reject it in both the UI and the API with a clear message and create no document.
7. WHEN an import succeeds, THE App SHALL open the new document in the editor, owned by the current user.

### Requirement 7: API validation and error handling

**User Story:** As a developer, I want consistent and safe API behavior, so that failures are predictable.

#### Acceptance Criteria

1. THE App SHALL validate every request body and parameter at the API boundary and respond with 400 and a field-level message for invalid input.
2. THE App SHALL use one error response shape, `{ "error": { "code": string, "message": string } }`, for every failure.
3. THE App SHALL use status codes 401 (unauthenticated), 403 (authenticated but not allowed), 404 (not found or hidden), and 413 (file too large) consistently.
4. THE App SHALL NOT expose stack traces or internal error details in any response or page.
5. WHEN a page or request is loading, THE App SHALL show a loading state.

### Requirement 8: Data model and seeding

**User Story:** As a developer, I want a small, typed schema and repeatable setup, so that the app runs from a clean checkout.

#### Acceptance Criteria

1. THE App SHALL persist data in Postgres using three tables: `User`, `Document`, and `DocumentShare`.
2. THE App SHALL enforce a unique email on `User` and a unique (documentId, userId) pair on `DocumentShare`.
3. THE App SHALL provide a seed command that creates the three Seeded_Users and is safe to run more than once.
4. THE App SHALL run locally with one documented command after dependencies are installed and the database is migrated.

### Requirement 9: Automated tests

**User Story:** As a reviewer, I want evidence the permission rules and the golden path work, so that I can trust the submission.

#### Acceptance Criteria

1. THE App SHALL include unit tests for the Access_Resolver covering: Owner can view, edit, share, and delete; Editor_Role can view and edit but not share or delete; Viewer_Role can only view; an unshared user has no access; a duplicate share is rejected.
2. THE App SHALL include one end-to-end test: log in as Alice, create a document, type text, apply bold and a heading, wait for `Saved`, reload and assert the content, share with Bob, log in as Bob, and open it from **Shared with me**.
3. THE end-to-end test SHALL type into the editor with keyboard input and SHALL NOT use `fill()` on the `contenteditable` element.

### Requirement 10: Deployment and documentation

**User Story:** As a reviewer, I want a live URL and clear documents, so that I can evaluate without local setup.

#### Acceptance Criteria

1. THE App SHALL be deployable to Vercel with a hosted Postgres database, with all configuration in documented environment variables.
2. THE deployed App SHALL support the full golden path, including upload, in a fresh browser session.
3. THE repository SHALL include `README.md`, `ARCHITECTURE.md`, `AI_WORKFLOW.md`, and `SUBMISSION.md` with the contents listed in the build plan.
4. THE README and ARCHITECTURE documents SHALL list the cut features (real-time collaboration, comments, version history, rich permissions) as deliberate tradeoffs.

### Requirement 11: Code quality and dependency discipline

**User Story:** As a reviewer, I want clean, minimal code, so that the submission shows engineering judgment.

#### Acceptance Criteria

1. THE App SHALL use the latest stable Next.js and Tailwind CSS and SHALL add a runtime dependency only when it replaces substantial code that would otherwise be hand-written.
2. THE App SHALL use `node:crypto` for password hashing and session signing instead of a third-party auth library.
3. THE App SHALL keep all business rules, including permissions, in pure functions that do not import framework or database code.
4. THE codebase SHALL contain no comments that restate the code, and SHALL pass type-checking and linting with zero errors.
5. THE UI SHALL use a consistent design system with accessible contrast, visible focus states, keyboard-operable controls, and 44 px minimum touch targets for primary actions.
