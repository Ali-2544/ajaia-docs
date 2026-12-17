import { FilePlus2 } from "lucide-react";

import { DocumentCard } from "@/components/document-card";
import type { DocumentCardData } from "@/components/document-card";
import { Header } from "@/components/header";
import { ImportFileButton } from "@/components/import-file-button";
import { NewDocumentButton } from "@/components/new-document-button";
import { requireUser } from "@/lib/auth";
import { formatUpdatedAt } from "@/lib/format";
import { SUPPORTED_LABEL } from "@/lib/import";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage() {
  const user = await requireUser();

  const [ownedRows, shareRows] = await Promise.all([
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

  const owned: DocumentCardData[] = ownedRows.map((row) => ({
    id: row.id,
    title: row.title,
    updatedLabel: formatUpdatedAt(row.updatedAt),
    canDelete: true,
  }));

  const shared: DocumentCardData[] = shareRows.map(({ document }) => ({
    id: document.id,
    title: document.title,
    updatedLabel: formatUpdatedAt(document.updatedAt),
    ownerName: document.owner.name,
    canDelete: false,
  }));

  const isEmpty = owned.length === 0 && shared.length === 0;

  return (
    <>
      <Header user={user} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-ink">Documents</h1>
            <p className="mt-1 text-sm text-muted">
              Everything you own, and everything shared with you.
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:items-end">
            <div className="flex flex-wrap items-center gap-2">
              <ImportFileButton />
              <NewDocumentButton />
            </div>
            <p className="text-xs text-muted">{SUPPORTED_LABEL}</p>
          </div>
        </div>

        {isEmpty ? (
          <div className="mt-12 flex flex-col items-center rounded-xl border border-dashed border-line bg-white/70 px-6 py-16 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-accent-soft">
              <FilePlus2 className="size-7 text-accent" aria-hidden />
            </span>
            <p className="mt-4 text-base font-medium text-ink">No documents yet</p>
            <p className="mt-1 text-sm text-muted">Create one or import a file.</p>
          </div>
        ) : (
          <>
            <Section title="My documents" documents={owned} />
            <Section title="Shared with me" documents={shared} />
          </>
        )}
      </main>
    </>
  );
}

function Section({ title, documents }: { title: string; documents: DocumentCardData[] }) {
  return (
    <section className="mt-10">
      <h2 className="text-xs font-semibold tracking-wide text-muted uppercase">
        {title} ({documents.length})
      </h2>

      {documents.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-line bg-white/60 px-4 py-6 text-sm text-muted">
          {title === "My documents"
            ? "You have no documents yet. Create one to get started."
            : "Nothing has been shared with you yet."}
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {documents.map((document) => (
            <li key={document.id}>
              <DocumentCard document={document} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
