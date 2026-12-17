"use client";

import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { useToast } from "@/components/toast";
import { MAX_FILE_BYTES, SUPPORTED_EXTENSIONS, SUPPORTED_LABEL, isSupported } from "@/lib/import";

/** Uploads a .txt/.md file to /api/documents/import, then opens the new document. */
export function ImportFileButton({ variant = "button" }: { variant?: "button" | "card" }) {
  const router = useRouter();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setPending(true);
    setError(null);

    try {
      const form = new FormData();
      form.append("file", file);

      const response = await fetch("/api/documents/import", {
        method: "POST",
        body: form,
      });

      const body = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(body?.error ?? "Could not import that file");
      }

      toast({ kind: "success", text: `Imported "${body.title}"` });
      router.push(`/docs/${body.id}`);
    } catch (cause) {
      const text = cause instanceof Error ? cause.message : "Could not import that file";
      setError(text);
      toast({ kind: "error", text });
      setPending(false);
    }
  }

  function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Let the same file be picked again after an error.
    event.target.value = "";
    if (!file) return;

    // Same rules as the server, checked here for instant feedback.
    if (!isSupported(file.name)) {
      const text = `That file type isn't supported. ${SUPPORTED_LABEL}`;
      setError(text);
      toast({ kind: "error", text });
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError("That file is larger than 1 MB.");
      toast({ kind: "error", text: "That file is larger than 1 MB." });
      return;
    }

    if (file.size === 0) {
      setError("That file is empty.");
      toast({ kind: "error", text: "That file is empty." });
      return;
    }

    void upload(file);
  }

  const fileInput = (
    <input
      ref={input}
      type="file"
      accept={SUPPORTED_EXTENSIONS.join(",")}
      onChange={onPick}
      className="hidden"
    />
  );

  if (variant === "card") {
    return (
      <>
        {fileInput}
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={pending}
          className="group flex w-32 shrink-0 cursor-pointer flex-col items-center gap-2 rounded-xl border border-line bg-white p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-md focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="flex h-20 w-full items-center justify-center rounded-md border border-line/70 bg-canvas/40 transition-colors group-hover:bg-accent-soft/50">
            <Upload className="size-6 text-accent" aria-hidden />
          </span>
          <span className="text-xs font-medium text-ink">
            {pending ? "Importing…" : "Import file"}
          </span>
        </button>
      </>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {fileInput}
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={pending}
        className="flex cursor-pointer items-center gap-2 rounded-md border border-line bg-white px-4 py-2 text-sm font-medium text-ink transition hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Upload className="size-4 text-muted" aria-hidden />
        {pending ? "Importing…" : "Import file"}
      </button>
      {error ? <p className="max-w-60 text-right text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
