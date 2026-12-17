import Link from "next/link";

import { Header } from "@/components/header";
import { ImportFileButton } from "@/components/import-file-button";
import { NewDocumentButton } from "@/components/new-document-button";
import { requireUser } from "@/lib/auth";
import { formatUpdatedAt } from "@/lib/format";
import { SUPPORTED_LABEL } from "@/lib/import";
import { prisma } from "@/lib/prisma";

type Row = {
  id: string;
  title: string;
  updatedAt: Date;
  ownerName?: string;
};

export default async function DashboardPage() {
  const user = await requireUser();

  const [owned, shares] = await Promise.all([
    prisma.document.findMany({
      where: { ownerId: user.id },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, updatedAt: true },
    }),
    prisma.documentShare.findMany({
      where: { userId: user.id },
      orderBy: { document: { updatedAt: "desc" } },
      select: {
        document: {
          select: {
            id: true,
            title: true,
            updatedAt: true,
            owner: { select: { name: true } },
          },
        },
      },
    }),
  ]);

  const shared: Row[] = shares.map(({ document }) => ({
    id: document.id,
    title: document.title,
    updatedAt: document.updatedAt,
    ownerName: document.owner.name,
  }));

  return (
    <>
      <Header user={user} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-ink">Documents</h1>
            <p className="mt-1 text-sm text-muted">
              Everything you own, and everything shared with you.
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <ImportFileButton />
              <NewDocumentButton />
            </div>
            <p className="text-xs text-muted">{SUPPORTED_LABEL}</p>
          </div>
        </div>

        {owned.length === 0 && shared.length === 0 ? (
          <p className="mt-10 rounded-lg border border-dashed border-line bg-white/60 px-4 py-12 text-center text-sm text-muted">
            No documents yet — create one or import a file.
          </p>
        ) : (
          <>
            <Section
              title="My documents"
              empty="You have no documents yet. Create one to get started."
              rows={owned}
            />

            <Section
              title="Shared with me"
              empty="Nothing has been shared with you yet."
              rows={shared}
            />
          </>
        )}
      </main>
    </>
  );
}

function Section({
  title,
  empty,
  rows,
}: {
  title: string;
  empty: string;
  rows: Row[];
}) {
  return (
    <section className="mt-10">
      <h2 className="text-xs font-semibold tracking-wide text-muted uppercase">{title}</h2>

      {rows.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-line bg-white/60 px-4 py-6 text-sm text-muted">
          {empty}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line overflow-hidden rounded-lg border border-line bg-white">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/docs/${row.id}`}
                className="flex items-center gap-4 px-4 py-3 transition hover:bg-accent-soft"
              >
                <span aria-hidden className="text-xl leading-none">
                  📄
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-ink">{row.title}</span>
                    {row.ownerName ? (
                      <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                        Shared
                      </span>
                    ) : null}
                  </span>
                  {row.ownerName ? (
                    <span className="block truncate text-xs text-muted">
                      Owned by {row.ownerName}
                    </span>
                  ) : null}
                </span>

                <span className="shrink-0 text-xs text-muted">
                  {formatUpdatedAt(row.updatedAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
