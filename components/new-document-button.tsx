"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/** Creates a document through POST /api/documents, then opens it. */
export function NewDocumentButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createDocument() {
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "Could not create the document");
      }

      const document = await response.json();
      router.push(`/docs/${document.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the document");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={createDocument}
        disabled={pending}
        className="cursor-pointer rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Creating…" : "New document"}
      </button>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
