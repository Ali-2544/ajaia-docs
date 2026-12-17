import type { JSONContent } from "@tiptap/react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Header } from "@/components/header";
import { canAccess } from "@/lib/access";
import { requireUser } from "@/lib/auth";
import { EMPTY_DOC, loadDocumentWithAccess, peopleWithAccess } from "@/lib/documents";

import { DocumentEditor } from "./document-editor";

export default async function DocumentPage({ params }: PageProps<"/docs/[id]">) {
  const user = await requireUser();
  const { id } = await params;

  const document = await loadDocumentWithAccess(id);

  if (!document) notFound();

  const role = canAccess(document, user.id, document.shares);

  if (!role) {
    return (
      <>
        <Header user={user} />
        <main className="flex flex-1 items-center justify-center p-6">
          <div className="max-w-sm rounded-lg border border-line bg-white p-8 text-center shadow-sm">
            <h1 className="text-lg font-semibold text-ink">No access</h1>
            <p className="mt-2 text-sm text-muted">
              This document hasn&apos;t been shared with {user.name}.
            </p>
            <Link
              href="/"
              className="mt-5 inline-block text-sm font-medium text-accent hover:underline"
            >
              ← Back to documents
            </Link>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Header user={user} />
      <DocumentEditor
        documentId={document.id}
        initialTitle={document.title}
        initialContent={(document.content as JSONContent | null) ?? EMPTY_DOC}
        role={role}
        ownerName={document.owner.name}
        people={peopleWithAccess(document)}
      />
    </>
  );
}
