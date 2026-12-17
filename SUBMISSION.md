# Submission

**Live app:** https://ajaia-docs-five-hazel.vercel.app
**Repository:** https://github.com/Ali-2544/ajaia-docs
**Walkthrough video:** see [VIDEO_URL.txt](VIDEO_URL.txt)

## Test accounts

Mock login — pick a user on `/login`, no password.

| Name  | Email            |
| ----- | ---------------- |
| Alice | alice@ajaia.test |
| Bob   | bob@ajaia.test   |
| Carol | carol@ajaia.test |

To see sharing, log in as Alice, share a document with `bob@ajaia.test`, then
switch user from the avatar menu. Carol should have no access to it.

## What's in this folder

| File | Contents |
| --- | --- |
| `README.md` | What it is, the live URL, test accounts, a 60-second walkthrough, features, local setup, stack |
| `ARCHITECTURE.md` | Stack rationale, data model, access control, import/export design, priorities, deliberate cuts, status |
| `AI_WORKFLOW.md` | How I used AI, what I overrode, the bugs verification caught, how I verified |
| `SUBMISSION.md` | This file |
| `VIDEO_URL.txt` | Link to the walkthrough video |
| Source code | `app/` routes and pages · `components/` UI · `lib/` pure logic and data access · `prisma/` schema, migration and seed |

Tests sit next to the code they cover: `lib/access.test.ts`,
`lib/sharing.test.ts`, `lib/import.test.ts`, `lib/export.test.ts`.

## Running it locally

```bash
npm install
cp .env.example .env     # set DATABASE_URL to a Postgres connection string
npm run db:migrate
npm run db:seed
npm run dev              # http://localhost:3000
npm test                 # 55 tests
```

Full detail in [README.md](README.md).

## Working

Mock auth and user switching · dashboard with document previews, title search,
section counts and per-card actions (open, rename, download, delete) · create,
rename and delete documents · TipTap editor with headings 1–3, bold, italic,
underline, strikethrough, lists, blockquote, undo/redo, placeholder and word
count · debounced autosave with a Saving / Saved / error indicator · share by
email, revoke access, see everyone with access · import `.txt`, `.md` and `.docx`
up to 1 MB with formatting preserved · export Markdown and PDF · access control
enforced on every route · 55 passing tests · deployed to Vercel.

## Incomplete

- **No real authentication.** Login is a user picker; anyone can be anyone.
- **No concurrent-edit handling.** Autosave is last-write-wins; two people
  editing the same document at once will overwrite each other.
- **No read-only sharing.** A share grants read and write. Only the owner can
  share or delete.
- **Import fidelity.** `.docx` keeps headings, emphasis and flat lists; nested
  lists, tables and images are dropped.
- **No pagination** on the dashboard, and no autocomplete in the share dialog —
  you need the exact email.

## Next steps

In priority order: real authentication (NextAuth, leaving `canAccess` untouched);
a `role` column on `DocumentShare` for viewer vs editor, enforced in the same pure
module; version history, which is cheap because content is already JSON; then
real-time presence via Yjs and TipTap's collaboration extension.
