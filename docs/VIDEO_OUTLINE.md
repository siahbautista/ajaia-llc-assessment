# Video outline

Target: under five minutes. Record against the live URL in a fresh browser window. Keep a second window ready for Bob. Have `tests/e2e/fixtures/imported-plan.md` or your own `.md` file ready to upload.

1. **Login (0:00).** Open `/login`. Point out the demo accounts list. Click Alice and sign in. The password is `docshare-demo`.
2. **Create and format (0:30).** Click **New document**. Rename it in the title field. Type a line, then use each toolbar control: Bold, Italic, Underline, Heading 1, 2, and 3, Bulleted list, Numbered list. Show the pressed state of each button.
3. **Persistence (1:15).** Wait for **Saved** in the header. Reload the page. The text and formatting remain.
4. **Share (1:45).** Click **Share**. Enter `bob@example.com`, choose Editor, and share. In the second window, sign in as Bob. Show the document under **Shared with me** with Alice's name and the Editor badge. Edit it as Bob. Back in Alice's window, show **My documents** against **Shared with me**. Optionally, share with Carol as Viewer and show the read-only page without a toolbar.
5. **Import (2:30).** In Alice's dashboard, upload a `.md` file. It opens as a new document with the file name as the title. Edit a line and wait for **Saved**. Mention the `.txt` and `.md` types and the 1 MB limit.
6. **What I cut (3:15).** Real-time collaboration, comments, version history, rich permissions, PDF export, image upload, OAuth, and `.docx`. Saves are last-write-wins.
7. **One decision (3:35).** Pick one: content stored as validated Tiptap JSON, not HTML; or the single permission resolver (`resolveRole` and `authorize` in `src/lib/domain/access.ts`) that every server route calls, with 404 for documents the user cannot see.
8. **AI (4:10).** Kiro with a spec and sub-agents. Name one thing you corrected, for example the ordered-list attrs bug that blocked autosave or the base64url signature bug a property test found. Name one thing you rejected, such as real-time collaboration. See `AI_WORKFLOW.md`.

Before recording: run through steps 1 to 5 once on the live site, and delete any leftover test documents.
