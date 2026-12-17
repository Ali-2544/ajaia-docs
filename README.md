# Docs Lite

A lightweight collaborative document editor (Google Docs-lite).

Next.js (App Router) · TypeScript · Tailwind CSS · TipTap · Prisma · PostgreSQL (Neon) · Vitest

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
returns **403** when the role is `null`. Deleting additionally requires `"owner"`.
Unit tests: [`lib/access.test.ts`](lib/access.test.ts).

## API

| Method   | Route                  | Notes                                                   |
| -------- | ---------------------- | ------------------------------------------------------- |
| `GET`    | `/api/documents`       | `{ owned, shared }`; shared rows carry the owner's name  |
| `POST`   | `/api/documents`       | Creates "Untitled document" → `201`                     |
| `GET`    | `/api/documents/[id]`  | Document + the caller's `role`                           |
| `PATCH`  | `/api/documents/[id]`  | `title` (trimmed, 1–200) and/or `content`                |
| `DELETE` | `/api/documents/[id]`  | Owner only → `204`                                       |

Errors come back as `{ "error": string, "details"?: unknown }` with `400`
(validation), `401` (not logged in), `403` (no access), `404`, or `500`.

## Deploying to Vercel

Set `DATABASE_URL` in the project's environment variables and deploy. Nothing is
written to the local filesystem. `prisma generate` runs on `postinstall` and in
`build`; run `npm run db:deploy` to apply migrations.

## Not in this phase

Sharing UI and file upload are phase 2. Share rows can be created directly in
the database today, and the dashboard, access checks and API already handle them.
