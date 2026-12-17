"use client";

import { FilePlus2, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { DocumentCard } from "@/components/document-card";
import type { DocumentCardData } from "@/components/document-card";
import { ImportFileButton } from "@/components/import-file-button";
import { NewDocumentButton } from "@/components/new-document-button";

/** Dashboard body: the "start a new document" strip, search, and both sections. */
export function DocumentBrowser({
  owned,
  shared,
  supportedLabel,
}: {
  owned: DocumentCardData[];
  shared: DocumentCardData[];
  supportedLabel: string;
}) {
  const [query, setQuery] = useState("");

  const needle = query.trim().toLowerCase();
  const filter = useMemo(
    () => (documents: DocumentCardData[]) =>
      needle.length === 0
        ? documents
        : documents.filter((document) => document.title.toLowerCase().includes(needle)),
    [needle],
  );

  const visibleOwned = filter(owned);
  const visibleShared = filter(shared);
  const nothingMatches =
    needle.length > 0 && visibleOwned.length === 0 && visibleShared.length === 0;
  const hasNothingAtAll = owned.length === 0 && shared.length === 0;

  return (
    <>
      <section className="mt-8">
        <h2 className="text-xs font-semibold tracking-wide text-muted uppercase">
          Start a new document
        </h2>

        <div className="mt-3 flex flex-wrap items-start gap-3">
          <NewDocumentButton variant="card" />
          <ImportFileButton variant="card" />
          <p className="self-center text-xs text-muted">{supportedLabel}</p>
        </div>
      </section>

      <div className={`relative mt-10 ${hasNothingAtAll ? "hidden" : ""}`}>
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
          aria-hidden
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search documents by title"
          aria-label="Search documents by title"
          className="w-full rounded-lg border border-line bg-white py-2.5 pr-3 pl-9 text-sm text-ink transition-colors placeholder:text-muted/80 focus:border-accent focus:ring-2 focus:ring-accent/20 focus:outline-none sm:max-w-sm"
        />
      </div>

      {hasNothingAtAll ? (
        <div className="mt-10 flex flex-col items-center rounded-xl border border-dashed border-line bg-white/70 px-6 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-accent-soft">
            <FilePlus2 className="size-7 text-accent" aria-hidden />
          </span>
          <p className="mt-4 text-base font-medium text-ink">No documents yet</p>
          <p className="mt-1 text-sm text-muted">Create one or import a file to get started.</p>
        </div>
      ) : nothingMatches ? (
        <p className="mt-8 rounded-xl border border-dashed border-line bg-white/60 px-4 py-10 text-center text-sm text-muted">
          No documents match &ldquo;{query.trim()}&rdquo;.
        </p>
      ) : (
        <>
          <Section title="My documents" documents={visibleOwned} searching={needle.length > 0} />
          <Section title="Shared with me" documents={visibleShared} searching={needle.length > 0} />
        </>
      )}
    </>
  );
}

function Section({
  title,
  documents,
  searching,
}: {
  title: string;
  documents: DocumentCardData[];
  searching: boolean;
}) {
  if (searching && documents.length === 0) return null;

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
