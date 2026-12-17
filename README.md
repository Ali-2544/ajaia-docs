# Docs Lite

A lightweight collaborative document editor (Google Docs-lite).

Next.js (App Router) · TypeScript · Tailwind CSS · TipTap · Prisma · PostgreSQL (Neon) · Vitest

Documents are owned by a user, can be shared with other users by email, and can
be created from an uploaded `.txt`, `.md` or `.docx` file.

## Running locally

```bash
npm install
cp .env.example .env     # then set DATABASE_URL to your Postgres/Neon URL
npx prisma migrate dev   # create the schema
npx prisma db seed       # add Alice, Bob and Carol
npm run dev              # http://localhost:3000
```

Pick one of the three seeded users on `/login`. There are no passwords — see
"Mock auth" below.

## Scripts

| Script             | What it does                              |
| ------------------ | ----------------------------------------- |
| `npm run dev`      | Dev server                                |
| `npm run build`    | `prisma generate` + production build      |
| `npm start`        | Serve the production build                |
| `npm test`         | Vitest (unit tests)                       |
| `npm run lint`     | ESLint                                    |
| `npm run db:migrate` | `prisma migrate dev`                    |
| `npm run db:deploy`  | `prisma migrate deploy` (CI / Vercel)   |
| `npm run db:seed`    | `prisma db seed`                        |

## Data model

- **User** — `id`, `email` (unique), `name`
- **Document** — `id`, `title`, `content` (TipTap JSON), `ownerId`, timestamps
- **DocumentShare** — `id`, `documentId`, `userId`, `createdAt`, unique on
  `(documentId, userId)`

Deleting a user or a document cascades to its shares.

## Mock auth

A deliberate scope cut: `/login` lists the seeded users and stores the chosen
`userId` in an httpOnly cookie. There is no password and no verification — any
visitor can be any seeded user. [`lib/auth.ts`](lib/auth.ts) is the only module
that reads the cookie, so swapping in a real provider is a local change.

## Access control

All of it lives in one pure module, [`lib/access.ts`](lib/access.ts), with no
Prisma or request context:

```ts
canAccess(doc, userId, shares) // -> "owner" | "shared" | null
```

Every API route that reads or writes a document resolves a role through it and
returns **403** when the role is `null`. Deleting, sharing and un-sharing
additionally require `"owner"`.

The sharing rules themselves live in [`lib/sharing.ts`](lib/sharing.ts), also
pure, so the order of the checks is testable without a database — in particular
that ownership is checked *before* the email is looked up, so a non-owner cannot
use the endpoint to probe which accounts exist.

Unit tests: [`lib/access.test.ts`](lib/access.test.ts),
[`lib/sharing.test.ts`](lib/sharing.test.ts).

## API

| Method   | Route                  | Notes                                                   |
| -------- | ---------------------- | ------------------------------------------------------- |
| `GET`    | `/api/documents`       | `{ owned, shared }`; shared rows carry the owner's name  |
| `POST`   | `/api/documents`       | Creates "Untitled document" → `201`                     |
| `GET`    | `/api/documents/[id]`  | Document + the caller's `role`                           |
| `PATCH`  | `/api/documents/[id]`  | `title` (trimmed, 1–200) and/or `content`                |
| `DELETE` | `/api/documents/[id]`  | Owner only → `204`                                       |
| `POST`   | `/api/documents/[id]/shares` | `{ email }`; owner only → `201 { people }`        |
| `DELETE` | `/api/documents/[id]/shares/[userId]` | Owner only → `204`                      |
| `POST`   | `/api/documents/import` | `multipart/form-data` with `file` → `201`               |

`GET /api/documents/[id]` includes `people`: everyone who can open the document,
the owner first, each with a `role` of `"owner"` or `"shared"`. That is what the
share dialog renders.

Errors come back as `{ "error": string, "details"?: unknown }`:

| Status | When                                                              |
| ------ | ----------------------------------------------------------------- |
| `400`  | Validation, including sharing with yourself and an empty file       |
| `401`  | Not logged in                                                       |
| `403`  | No access, or not the owner for an owner-only action                |
| `404`  | No such document, no user with that email, or no such share         |
| `409`  | Already shared with that person                                     |
| `413`  | Upload over 1 MB                                                    |
| `415`  | Unsupported file type                                               |

## File import

`POST /api/documents/import` turns an upload into a new document; the title is
the filename without its extension.

The conversion is a pure module, [`lib/import.ts`](lib/import.ts) — string in,
TipTap JSON out, no filesystem and no database:

- **`.md`** — ATX headings, `**bold**`, `_italic_`, `` `code` ``, bullet and
  numbered lists, blockquotes, fenced code, horizontal rules and backslash
  escapes become real TipTap nodes and marks.
- **`.txt`** — blank lines separate paragraphs, single newlines become line
  breaks, and markdown syntax is left as literal text.
- **`.docx`** — [`lib/docx.ts`](lib/docx.ts) runs mammoth's markdown writer,
  which emits exactly the subset above, so Word files reuse the markdown path.
  Nested lists and tables are not preserved.

Limits are 1 MB and the extensions above; the same checks run in the browser for
immediate feedback and again on the server, which is the one that counts.
Unit tests: [`lib/import.test.ts`](lib/import.test.ts).

## Export

Anyone with access can export, from the **Download** menu in the editor or a
card's **⋯** menu on the dashboard:

- **Markdown (.md)** — [`lib/export.ts`](lib/export.ts) is the pure mirror of
  the importer: TipTap JSON in, Markdown out, downloaded as `<title>.md`.
  Underline has no Markdown equivalent, so it is written as `<u>…</u>`.
- **PDF** — `window.print()` with a print stylesheet that drops the app bar,
  toolbar and toasts and prints the title plus the page alone.

`lib/export.test.ts` covers the conversion and round-trips markdown through
import and back, asserting the output is byte-identical and stable on a second
pass.

## Deploying to Vercel

Set `DATABASE_URL` in the project's environment variables and deploy. Nothing is
written to the local filesystem. `prisma generate` runs on `postinstall` and in
`build`; run `npm run db:deploy` to apply migrations.

## Known limits

- Mock auth, as above: no passwords, and any visitor can be any seeded user.
- Autosave is last-write-wins. Two people editing the same document at the same
  moment will overwrite each other; there is no operational transform or CRDT.
- Sharing grants read and write. There is no read-only or comment-only role.
- Imported `.docx` keeps headings, emphasis and flat lists; nested lists, tables
  and images are dropped.
- Markdown export covers the same subset it imports. Nested lists flatten, and
  PDF export depends on the browser's print dialog rather than a server-side
  renderer.
# ajaia-docs
