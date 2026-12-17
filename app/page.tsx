import type { JSONContent } from "@tiptap/react";

import { DocumentBrowser } from "@/components/document-browser";
import type { DocumentCardData } from "@/components/document-card";
import { Header } from "@/components/header";
import { requireUser } from "@/lib/auth";
import { documentPreviewLines } from "@/lib/export";
import { formatUpdatedAt } from "@/lib/format";
import { SUPPORTED_LABEL } from "@/lib/import";
import { prisma } from "@/lib/prisma";

function greeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default async function DashboardPage() {
  const user = await requireUser();

  const [ownedRows, shareRows] = await Promise.all([
    prisma.document.findMany({
      where: { ownerId: user.id },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, updatedAt: true, content: true },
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
            content: true,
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
    previewLines: documentPreviewLines(row.content as JSONContent | null),
    canDelete: true,
  }));

  const shared: DocumentCardData[] = shareRows.map(({ document }) => ({
    id: document.id,
    title: document.title,
    updatedLabel: formatUpdatedAt(document.updatedAt),
    previewLines: documentPreviewLines(document.content as JSONContent | null),
    ownerName: document.owner.name,
    canDelete: false,
  }));

  return (
    <>
      <Header user={user} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">
          {greeting(new Date())}, {user.name}
        </h1>
        <p className="mt-1 text-sm text-muted">
          Everything you own, and everything shared with you.
        </p>

        <DocumentBrowser owned={owned} shared={shared} supportedLabel={SUPPORTED_LABEL} />
      </main>
    </>
  );
}
