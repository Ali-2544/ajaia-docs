"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

import { MAX_FILE_BYTES, SUPPORTED_EXTENSIONS, SUPPORTED_LABEL, isSupported } from "@/lib/import";

/** Uploads a .txt/.md file to /api/documents/import, then opens the new document. */
export function ImportFileButton() {
  const router = useRouter();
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

      router.push(`/docs/${body.id}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not import that file");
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
      setError(`That file type isn't supported. ${SUPPORTED_LABEL}`);
      return;
    }

    if (file.size > MAX_FILE_BYTES) {
      setError("That file is larger than 1 MB.");
      return;
    }

    if (file.size === 0) {
      setError("That file is empty.");
      return;
    }

    void upload(file);
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <input
        ref={input}
        type="file"
        accept={SUPPORTED_EXTENSIONS.join(",")}
        onChange={onPick}
        className="hidden"
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={pending}
        className="cursor-pointer rounded-md border border-line bg-white px-4 py-2 text-sm font-medium text-ink transition hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Importing…" : "Import file"}
      </button>
      {error ? <p className="max-w-60 text-right text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
