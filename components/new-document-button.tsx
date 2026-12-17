"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useToast } from "@/components/toast";

/** Creates a document through POST /api/documents, then opens it. */
export function NewDocumentButton({ variant = "button" }: { variant?: "button" | "card" }) {
  const router = useRouter();
  const toast = useToast();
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
      const text = cause instanceof Error ? cause.message : "Could not create the document";
      setError(text);
      toast({ kind: "error", text });
      setPending(false);
    }
  }

  if (variant === "card") {
    return (
      <button
        type="button"
        onClick={createDocument}
        disabled={pending}
        className="group flex w-32 shrink-0 cursor-pointer flex-col items-center gap-2 rounded-xl border border-line bg-white p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-md focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className="flex h-20 w-full items-center justify-center rounded-md border border-line/70 bg-canvas/40 transition-colors group-hover:bg-accent-soft/50">
          <Plus className="size-6 text-accent" aria-hidden />
        </span>
        <span className="text-xs font-medium text-ink">
          {pending ? "Creating…" : "Blank document"}
        </span>
      </button>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={createDocument}
        disabled={pending}
        className="flex cursor-pointer items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Plus className="size-4" aria-hidden />
        {pending ? "Creating…" : "New document"}
      </button>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
