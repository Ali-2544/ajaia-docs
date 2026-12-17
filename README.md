# Docs Lite

A lightweight collaborative document editor — write, share and export rich-text documents.

**Live:** https://ajaia-docs-five-hazel.vercel.app

## Test accounts

Login is mocked: pick a user on `/login`, no password.

| Name  | Email              |
| ----- | ------------------ |
| Alice | alice@ajaia.test   |
| Bob   | bob@ajaia.test     |
| Carol | carol@ajaia.test   |

## 60-second walkthrough

1. **Log in as Alice.** Click "Log in as Alice" on `/login`.
2. **Create and format.** Click **Blank document**. Give it a title, then use the
   toolbar: the style picker (Normal text / Heading 1–3), **B**, *I*, underline,
   strikethrough, lists, quote. The indicator reads "Saving…" then "Saved ✓".
3. **Import a file.** Back on the dashboard, click **Import file** and pick any
   `.md`, `.txt` or `.docx`. It opens as a new document with the formatting kept
   and the filename as its title.
4. **Share with Bob.** In the editor, click **Share**, enter `bob@ajaia.test`,
   click **Share**. Bob appears under "People with access". Try
   `alice@ajaia.test` (refused: can't share with yourself) and
   `nobody@ajaia.test` (refused: no user with that email).
5. **Switch to Bob.** Use the avatar menu, top right. The document is under
   **Shared with me** with a "Shared" badge. Open it — the header shows
   "Shared with you by Alice" and no Share button — and edit it. Edits save.
6. **Switch to Carol.** The document is not on her dashboard, and opening its URL
   directly shows "No access".
7. **Download.** Back as Alice, use **Download** → *Markdown (.md)* for a file, or
   *PDF (print)*, which opens the browser print dialog with only the title and
   page showing.

## Features

- **Documents** — create, rename inline, delete (owner only, with confirmation).
- **Editor** — TipTap with headings 1–3, bold, italic, underline, strikethrough,
  bullet and numbered lists, blockquote, undo/redo, placeholder text and a word
  count. Autosaves 1s after you stop typing, with a Saving / Saved / error indicator.
- **Dashboard** — card grid with a text preview of each document, title search,
  "My documents" and "Shared with me" with counts, and per-card actions.
- **Sharing** — share by email with an existing user; owners can revoke. Shared
  users can read and edit; only the owner can share or delete.
- **Import** — `.txt`, `.md`, `.docx`, max 1 MB. Headings, bold, italic, inline
  code, bullet and numbered lists, blockquotes, fenced code and rules are
  converted to real formatting. The title comes from the filename.
- **Export** — Markdown (`.md`) from the editor or any dashboard card, and PDF via
  the browser's print dialog with a dedicated print stylesheet.
- **Mock auth** — pick one of three seeded users; the id is stored in an httpOnly
  cookie.

## Local setup

**Prerequisites:** Node.js 20+ (built on 22) and a PostgreSQL database. A free
[Neon](https://neon.tech) database works; there is no local file storage and no SQLite.

```bash
npm install                  # also runs prisma generate
cp .env.example .env         # then set DATABASE_URL
npm run db:migrate           # create the schema
npm run db:seed              # add Alice, Bob and Carol
npm run dev                  # http://localhost:3000
```

```bash
npm test                     # Vitest (55 tests)
npm run lint
npm run build
```

| Script               | What it does                         |
| -------------------- | ------------------------------------ |
| `npm run dev`        | Dev server                           |
| `npm run build`      | `prisma generate` + production build |
| `npm start`          | Serve the production build           |
| `npm test`           | Vitest                               |
| `npm run lint`       | ESLint                               |
| `npm run db:migrate` | `prisma migrate dev`                 |
| `npm run db:deploy`  | `prisma migrate deploy` (CI/Vercel)  |
| `npm run db:seed`    | `prisma db seed`                     |

## Tech stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · TipTap 3 ·
Prisma 7 · PostgreSQL (Neon) · Vitest · lucide-react · deployed on Vercel.

See [ARCHITECTURE.md](ARCHITECTURE.md) for design decisions and
[AI_WORKFLOW.md](AI_WORKFLOW.md) for how this was built.
