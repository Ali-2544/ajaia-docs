"use client";

import { Download, FileText, MoreHorizontal, Pencil, SquareArrowOutUpRight, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useToast } from "@/components/toast";
import { documentToMarkdown, downloadFilename } from "@/lib/export";

export type DocumentCardData = {
  id: string;
  title: string;
  updatedLabel: string;
  /** Set only for documents shared with the current user. */
  ownerName?: string;
  canDelete: boolean;
};

export function DocumentCard({ document: data }: { document: DocumentCardData }) {
  const router = useRouter();
  const toast = useToast();

  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(data.title);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const menu = useRef<HTMLDivElement>(null);
  const renameInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    function onPointerDown(event: MouseEvent) {
      if (menu.current && !menu.current.contains(event.target as Node)) setMenuOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }

    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (renaming) renameInput.current?.select();
  }, [renaming]);

  function open() {
    router.push(`/docs/${data.id}`);
  }

  async function commitRename() {
    const trimmed = title.trim();
    setRenaming(false);

    if (trimmed.length === 0 || trimmed === data.title) {
      setTitle(data.title);
      return;
    }

    setTitle(trimmed);

    try {
      const response = await fetch(`/api/documents/${data.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "Could not rename the document");
      }

      toast({ kind: "success", text: `Renamed to "${trimmed}"` });
      router.refresh();
    } catch (cause) {
      setTitle(data.title);
      toast({
        kind: "error",
        text: cause instanceof Error ? cause.message : "Could not rename the document",
      });
    }
  }

  async function downloadMarkdown() {
    setMenuOpen(false);
    setBusy(true);

    try {
      const response = await fetch(`/api/documents/${data.id}`);
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "Could not download the document");
      }

      const body = await response.json();
      const markdown = documentToMarkdown(body.content);

      const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
      const link = window.document.createElement("a");
      link.href = url;
      link.download = downloadFilename(body.title, "md");
      link.click();
      URL.revokeObjectURL(url);

      toast({ kind: "success", text: `Downloaded ${downloadFilename(body.title, "md")}` });
    } catch (cause) {
      toast({
        kind: "error",
        text: cause instanceof Error ? cause.message : "Could not download the document",
      });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);

    try {
      const response = await fetch(`/api/documents/${data.id}`, { method: "DELETE" });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "Could not delete the document");
      }

      setConfirmingDelete(false);
      toast({ kind: "success", text: `Deleted "${data.title}"` });
      router.refresh();
    } catch (cause) {
      setBusy(false);
      setConfirmingDelete(false);
      toast({
        kind: "error",
        text: cause instanceof Error ? cause.message : "Could not delete the document",
      });
    }
  }

  const menuItem =
    "flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left text-sm text-ink transition hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <>
      <div className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-white transition hover:border-accent/40 hover:shadow-md focus-within:border-accent/40">
        <button
          type="button"
          onClick={open}
          aria-label={`Open ${data.title}`}
          className="flex h-28 cursor-pointer items-center justify-center border-b border-line bg-canvas/60 transition group-hover:bg-accent-soft/50 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset focus-visible:outline-none"
        >
          <FileText className="size-9 text-muted/70" aria-hidden />
        </button>

        <div className="flex items-start gap-2 px-3.5 py-3">
          <div className="min-w-0 flex-1">
            {renaming ? (
              <input
                ref={renameInput}
                value={title}
                maxLength={200}
                aria-label="Rename document"
                onChange={(event) => setTitle(event.target.value)}
                onBlur={commitRename}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.blur();
                  }
                  if (event.key === "Escape") {
                    setTitle(data.title);
                    setRenaming(false);
                  }
                }}
                className="w-full rounded border border-accent px-1.5 py-0.5 text-sm font-medium text-ink focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={open}
                className="block w-full cursor-pointer truncate text-left text-sm font-medium text-ink hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
              >
                {title}
              </button>
            )}

            <p className="mt-1 truncate text-xs text-muted">Edited {data.updatedLabel}</p>

            {data.ownerName ? (
              <div className="mt-2 flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-[10px] font-semibold text-white"
                >
                  {data.ownerName.slice(0, 1).toUpperCase()}
                </span>
                <span className="truncate text-xs text-muted">{data.ownerName}</span>
                <span className="shrink-0 rounded-full bg-accent-soft px-1.5 py-0.5 text-[10px] font-medium text-accent">
                  Shared
                </span>
              </div>
            ) : null}
          </div>

          <div ref={menu} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((value) => !value)}
              disabled={busy}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={`Actions for ${data.title}`}
              className="cursor-pointer rounded-md p-1.5 text-muted transition hover:bg-canvas hover:text-ink focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
            >
              <MoreHorizontal className="size-4" aria-hidden />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                className="absolute right-0 z-20 mt-1 w-48 overflow-hidden rounded-lg border border-line bg-white py-1 shadow-lg"
              >
                <button type="button" role="menuitem" className={menuItem} onClick={open}>
                  <SquareArrowOutUpRight className="size-4 text-muted" aria-hidden />
                  Open
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className={menuItem}
                  onClick={() => {
                    setMenuOpen(false);
                    setRenaming(true);
                  }}
                >
                  <Pencil className="size-4 text-muted" aria-hidden />
                  Rename
                </button>

                <button type="button" role="menuitem" className={menuItem} onClick={downloadMarkdown}>
                  <Download className="size-4 text-muted" aria-hidden />
                  Download .md
                </button>

                {data.canDelete ? (
                  <>
                    <div className="my-1 h-px bg-line" aria-hidden />
                    <button
                      type="button"
                      role="menuitem"
                      className={`${menuItem} text-red-700 hover:bg-red-50`}
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmingDelete(true);
                      }}
                    >
                      <Trash2 className="size-4" aria-hidden />
                      Delete
                    </button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {confirmingDelete ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setConfirmingDelete(false);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={`delete-${data.id}`}
            className="w-full max-w-sm rounded-lg border border-line bg-white p-6 shadow-xl"
          >
            <h2 id={`delete-${data.id}`} className="text-base font-semibold text-ink">
              Delete this document?
            </h2>
            <p className="mt-2 text-sm text-muted">
              &ldquo;{data.title}&rdquo; and everyone&apos;s access to it will be removed. This
              can&apos;t be undone.
            </p>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="cursor-pointer rounded-md border border-line px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={remove}
                disabled={busy}
                className="cursor-pointer rounded-md bg-red-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-red-700 focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
