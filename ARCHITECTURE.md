# Architecture

## Stack, and why

**Next.js 16 (App Router) + TypeScript.** One codebase and one deploy for both UI
and API. Server Components query Postgres directly for page loads, so the
dashboard and editor render without a client round-trip; Route Handlers under
`app/api/` serve the mutations the client needs. A separate backend would have
cost setup time and bought nothing at this size.

**TipTap 3.** A ProseMirror wrapper with a JSON document model. Storing that JSON
rather than HTML means the document is structured data: it can be validated,
diffed, converted and rendered without parsing HTML, and migrating to real-time
collaboration later (Yjs) is a supported path rather than a rewrite.

**PostgreSQL (Neon) + Prisma 7.** A `Json` column fits the TipTap document
exactly. Neon is serverless Postgres on a free tier, which suits Vercel's
execution model; Prisma gives typed queries and a migration history. Prisma 7
requires a driver adapter, so `@prisma/adapter-pg` sits underneath.

**Vercel.** Nothing touches the filesystem, so uploads are parsed in memory and
written to the database. `prisma generate` runs on `postinstall` and in `build`.
The Prisma client is created lazily on first use and cached on `globalThis`, so
a build needs no `DATABASE_URL` and a warm container reuses one connection pool.

## Data model

```
User            id, email (unique), name
Document        id, title, content (Json — TipTap), ownerId → User, createdAt, updatedAt
DocumentShare   id, documentId → Document, userId → User, createdAt
                unique(documentId, userId)
```

`DocumentShare` is a join table rather than an array column on `Document`, so a
share is a row that can carry its own data — a role, an invitation state, an
expiry — without a migration that rewrites every document. Deleting a user or a
document cascades to its shares. Indexes cover `ownerId`, `updatedAt` and
`userId`, which are the three columns the dashboard queries order and filter by.

## Access control

Every decision about who may do what comes from one pure module,
[`lib/access.ts`](lib/access.ts):

```ts
canAccess(doc, userId, shares) // → "owner" | "shared" | null
```

It takes plain data and returns a role. No Prisma, no cookies, no request object.
Routes load the document and its shares, call it, and return **403** on `null`.
Deleting, sharing and un-sharing additionally require `"owner"`.

The reason for the shape is that authorization bugs are usually omissions — one
route that forgot the check — and a pure function makes the check cheap to call
and trivial to test. The whole policy is about twenty lines and is covered by
unit tests for owner, shared and stranger.

The sharing rules live in a second pure module, [`lib/sharing.ts`](lib/sharing.ts),
because their *ordering* is a security property: ownership is checked before the
email is looked up, so a non-owner cannot use the share endpoint to discover
which accounts exist. That ordering has its own test.

## Import and export

Both are pure, dependency-free modules — string in, TipTap JSON out, and back:

- [`lib/import.ts`](lib/import.ts) — a small Markdown parser (headings, bold,
  italic, inline code, bullet and numbered lists, blockquotes, fenced code,
  horizontal rules, backslash escapes) plus a plain-text mode where blank lines
  separate paragraphs and Markdown syntax stays literal.
- [`lib/export.ts`](lib/export.ts) — the mirror. Underline has no Markdown
  equivalent, so it is written as `<u>…</u>`.

**Markdown is the shared format.** `.docx` reuses the Markdown path:
[`lib/docx.ts`](lib/docx.ts) runs mammoth's Markdown writer, whose output is
exactly the subset the parser already understands. One converter, three input
formats, and no HTML-to-JSON step that would have needed a DOM on the server.

Because import and export are inverses, they can be tested as one:
`lib/export.test.ts` round-trips Markdown through import and back and asserts the
result is byte-identical, and that a second pass is stable. That is a stronger
check than asserting on either side alone.

Keeping all of this out of the route handlers means the file-format logic is
tested without a database, a server or an HTTP request.

## What I prioritised

Correctness of the things a reviewer can break first: access control, input
validation, and not losing a user's writing. Hence the pure authorization module
with tests, Zod validation on every write with specific status codes, and an
autosave that flushes a pending debounce on unmount rather than dropping the last
second of typing.

Then the data model, because it is the hardest thing to change later. Then the
editor and sharing. UI polish came last, deliberately.

## Deliberate cuts

| Cut | Why |
| --- | --- |
| **Real auth** | Mock login was specified. Only `lib/auth.ts` reads the cookie, so a real provider is a local change. |
| **Real-time collaboration** | Needs CRDT/OT plus a websocket server — days, not hours. Autosave is last-write-wins; two people editing at once will overwrite each other. |
| **Comments, version history** | Both need their own schema and UI. Neither is on the critical path for "can you build a document editor". |
| **Viewer vs editor roles** | A share grants read *and* write; only the owner can share or delete. `DocumentShare` is a table precisely so a `role` column can be added without reshaping anything. |
| **Nested lists and tables on import** | Flat lists cover the common case. Nested structure needs a real Markdown AST. |
| **PDF via a rendering library** | `window.print()` with a print stylesheet gives a correct, paginated PDF with no dependency and no serverless memory limits. |

## Status

**Working.** Mock auth and user switching · dashboard with previews, search and
per-card actions · create, rename, delete · TipTap editor with full toolbar,
placeholder, word count and debounced autosave · share by email, revoke, access
list · import `.txt`/`.md`/`.docx` · export `.md` and PDF · 55 passing tests ·
deployed on Vercel.

**Incomplete.** No real authentication. No concurrent-edit handling. No
read-only sharing. Imported `.docx` drops nested lists, tables and images. No
pagination on the dashboard. The share dialog has no autocomplete — you must know
the email.

**Next 2–4 hours.** In order: real auth (NextAuth with email magic links, keeping
`canAccess` untouched); a `role` column on `DocumentShare` for viewer vs editor,
enforced in the same pure module; version history, cheap to add because content is
already JSON — snapshot on save and diff; then real-time presence via Yjs and the
TipTap collaboration extension, which is the largest of the four and the reason it
is last.
