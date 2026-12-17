# AI workflow

## How I worked

Two tools, split by job:

- **Claude chat** — planning and scoping. I used it to turn the brief into
  phases, decide what to cut, and write the prompts I then handed to Claude Code.
- **Claude Code** — implementation, in this repository, with a terminal and the
  real database.

I worked in four passes, each one a prompt with explicit scope and a time box,
each ending in a commit:

| Commit | Scope |
| --- | --- |
| `cb18150` | Scaffold, Prisma schema and seed, mock auth, access control, API, dashboard, editor, first test |
| `8a4c459` | Sharing API and dialog, file import, loading and empty states |
| `7a00b00` | Markdown/PDF export, UI polish, deploy safety |
| `daaef34` | Portal dropdowns, dashboard previews and search, editor toolbar additions |

Scoping the prompts tightly ("don't add features I didn't ask for", "time-box
this to 20 minutes") mattered more than the prompts' wording. The two times I
left scope open, I got work I had to throw away.

## Where AI genuinely sped things up

- **Scaffolding and wiring.** Project setup, Prisma schema and seed, the API
  routes and their validation — mechanical work, done in minutes.
- **The TipTap toolbar.** Correct `isActive` wiring, the `useEditorState`
  subscription, and the active-state styling across a dozen controls.
- **The Markdown parser.** `lib/import.ts` and `lib/export.ts` are the densest
  code here — an inline tokenizer with nested marks, escapes and run-merging.
  Writing it by hand would have taken most of my budget.
- **Tests.** 55 of them, including the import/export round-trip, written far
  faster than I would have alone.
- **UI polish.** The card grid, dropdowns, toasts and typography pass.

## What I changed, rejected or caught

The useful part of the workflow was reviewing output, not generating it.

**Dependency choices I overrode.**
- Prisma's npm `latest` tag resolved to `8.0.0-rc.43` — a release candidate —
  while `@prisma/client` was stable at `7.10.1`. I pinned both to 7.10.1. I
  didn't want a take-home resting on an RC.
- The Next.js scaffold enabled `cacheComponents` and `partialPrefetching`. Every
  page here is per-user and cookie-driven, so Cache Components would have added
  Suspense ceremony for no caching benefit. I removed both.
- TipTap 3's StarterKit already bundles Underline, so registering it separately
  warns about a duplicate extension. I used
  `StarterKit.configure({ underline: false })` plus the explicit extension.
- mammoth's `convertToMarkdown` isn't in its TypeScript declarations (upstream
  calls it unofficial). Rather than scatter casts, I isolated one in
  [`lib/docx.ts`](lib/docx.ts).

**Design calls I made myself.**
- **`.docx` via Markdown, not HTML.** The obvious path is mammoth → HTML →
  TipTap JSON, which needs a DOM on the server. mammoth's Markdown writer emits
  exactly the subset my parser already handled, so `.docx` reuses the Markdown
  path. One converter, three formats. I verified it against a real `.docx` built
  with heading styles and `numbering.xml` before committing to it.
- **PDF via `window.print()`,** not a PDF library. A print stylesheet gives
  correct pagination and native fonts with no dependency and no serverless memory
  ceiling. It is less impressive and more reliable.
- **The scope cuts** in [ARCHITECTURE.md](ARCHITECTURE.md) — real-time
  collaboration, comments, version history, viewer vs editor roles — were mine.

**Bugs that only verification found.** These are the ones worth reading:

1. **`z.email()` validated before trimming.** A pasted `" bob@ajaia.test "` was
   rejected as an invalid address. The unit tests passed; the end-to-end script
   caught it because it deliberately shared with a padded, mixed-case email.
   Fixed with `z.string().trim().pipe(z.email())`.
2. **`app/favicon.ico` was an SVG with a `.ico` extension.** Turbopack failed to
   decode it and the build died — but only on a *cold* build. Every incremental
   build passed because `.next` had the artifact cached. I only found it by
   deleting `node_modules` and `.next` and running `npm ci && npm run build` to
   simulate Vercel. It would have failed the deploy.
3. **The build required `DATABASE_URL`.** My first Vercel deploy failed with
   "DATABASE_URL is not set" — I hadn't added the environment variable before
   deploying. Adding it in the Vercel project settings and redeploying fixed it,
   but the real problem was that `lib/prisma.ts` threw at *import* time, so
   `next build` demanded a database URL it had no reason to need. The client is
   now created lazily on first property access and cached on `globalThis`, so a
   build never touches the database and a warm container reuses one connection
   pool.
4. **Dropdown menus were clipped by their cards.** The card used
   `overflow-hidden` for its rounded thumbnail, which cut off the "⋯" menu. Tests
   and the build said nothing; I found it clicking around. Fixed by rendering
   menus in a portal on `document.body`.
5. **A lint failure I almost shipped.** I was running `npm run lint | tail`, and
   a pipe reports the *last* command's exit code — so a real error scrolled past
   and the chained success message still printed. The underlying error was a
   `setState`-in-effect violation in the new dropdown.

**Two "failures" that were my tests being wrong, not the app.** Worth
distinguishing: an end-to-end check reported that imported content didn't
round-trip, and that the dashboard was missing an owner's name. Both were
assertion bugs — Postgres `jsonb` doesn't preserve object key order, and React's
SSR emits `Owned by <!-- -->Alice` between adjacent text nodes. I fixed the
assertions, not the code.

## How I verified

- **55 automated tests** (Vitest) over the pure modules: access control, sharing
  rules, the Markdown parser, and an import→export round-trip asserted
  byte-identical and stable on a second pass.
- **End-to-end scripts against the real Neon database** for each phase, driving
  the running server over HTTP: ~30 checks for the core API and access rules,
  ~35 for sharing and import (including real multipart uploads and a real
  `.docx`), ~12 for the rendered UI. Every status code in the API table was
  asserted, including 403 for a non-owner and 409 for a duplicate share.
- **Scripts clean up after themselves.** Each records the ids it creates and
  deletes only those. That mattered: one run found pre-existing documents in the
  database, and checking before deleting showed they were mine from browser
  testing, not test residue. A blanket cleanup would have destroyed them.
- **Manual browser testing** after each phase, with all three users. I applied
  formatting and refreshed the page to confirm it had actually persisted rather
  than just rendered; shared a document with Bob and checked it appeared under
  "Shared with me" and that he could edit it; confirmed Carol got "No access";
  imported a `.md` file; and ran both downloads.

  Three things came out of that which nothing else caught: the card "⋯" menus
  were clipped inside their cards (bug 4 above), the first version of the UI
  looked too basic — which is why I asked for a redesign pass adding document
  previews, search, the text-style picker, placeholder text and the word count —
  and there was a leftover test document sitting in the database, which I
  deleted.
- **A clean `npm ci && npm run build`** with `node_modules`, `.next` and the
  generated Prisma client deleted, before deploying.

## Honest limitations

AI wrote most of the code here. It did not decide what to build, what to cut, or
what "done" meant, and it did not catch the five bugs above — a clean-room build,
an end-to-end script against a real database, and clicking around did. The parts
I'd defend in review are the ones I'd defend in any codebase: a single pure
authorization module every route goes through, file-format logic that is a tested
pure function rather than something buried in a route handler, and the decision
to spend the last hour on verification and deployment safety rather than more
features.

On the split: Claude Code wrote most of the code. I owned the scope and the cuts,
the phase plan and the prompts; I read every summary it produced, tested every
flow by hand, and decided what to accept, change or reject. I'd rather describe
it that way than quote a percentage of lines, which would measure the part that
mattered least.
