"use client";

import { Download, MoreHorizontal, Pencil, SquareArrowOutUpRight, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { DropdownMenu, menuItemClass } from "@/components/dropdown-menu";
import { useToast } from "@/components/toast";
import { avatarStyle, initial } from "@/lib/avatar";
import { documentToMarkdown, downloadFilename } from "@/lib/export";

export type DocumentCardData = {
  id: string;
  title: string;
  updatedLabel: string;
  /** First few lines of the document, for the thumbnail. */
  previewLines: string[];
  /** Set only for documents shared with the current user. */
  ownerName?: string;
  canDelete: boolean;
};

export function DocumentCard({ document: data }: { document: DocumentCardData }) {
  const router = useRouter();
  const toast = useToast();

  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(data.title);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const renameInput = useRef<HTMLInputElement>(null);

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
    setBusy(true);

    try {
      const response = await fetch(`/api/documents/${data.id}`);
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "Could not download the document");
      }

      const body = await response.json();
      const markdown = documentToMarkdown(body.content);
      const filename = downloadFilename(body.title, "md");

      const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
      const link = window.document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);

      toast({ kind: "success", text: `Downloaded ${filename}` });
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

  const ownerColors = data.ownerName ? avatarStyle(data.ownerName) : null;

  return (
    <>
      <div className="group flex flex-col rounded-xl border border-line bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-lg focus-within:border-accent/40">
        {/* Thumbnail: a small "paper" preview of the first lines. */}
        <button
          type="button"
          onClick={open}
          aria-label={`Open ${data.title}`}
          className="relative h-32 cursor-pointer overflow-hidden rounded-t-xl border-b border-line bg-canvas/50 px-3 pt-3 text-left transition-colors group-hover:bg-accent-soft/40 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset focus-visible:outline-none"
        >
          <div className="h-full overflow-hidden rounded-t-sm border border-line/70 border-b-0 bg-white px-2.5 pt-2.5 shadow-sm">
            {data.previewLines.length === 0 ? (
              <p className="text-[9px] text-muted/60 italic">Empty document</p>
            ) : (
              <div className="space-y-[3px]">
                {data.previewLines.map((line, index) => (
                  <p
                    key={index}
                    className="truncate text-[8px] leading-[1.5] text-ink/70"
                  >
                    {line}
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Fade the bottom of the preview into the card. */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-3 bottom-0 h-10 bg-gradient-to-b from-transparent to-white"
          />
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
                className="block w-full cursor-pointer truncate text-left text-sm font-medium text-ink transition-colors hover:text-accent focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
              >
                {title}
              </button>
            )}

            <p className="mt-1 truncate text-xs text-muted">Edited {data.updatedLabel}</p>

            {data.ownerName && ownerColors ? (
              <div className="mt-2 flex items-center gap-1.5">
                <span
                  aria-hidden
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-white ${ownerColors.avatar}`}
                >
                  {initial(data.ownerName)}
                </span>
                <span className="truncate text-xs text-muted">{data.ownerName}</span>
                <span
                  className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${ownerColors.chip}`}
                >
                  Shared
                </span>
              </div>
            ) : null}
          </div>

          <DropdownMenu
            width="w-48"
            trigger={({ open: isOpen, toggle, ref }) => (
              <button
                ref={ref}
                type="button"
                onClick={toggle}
                disabled={busy}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                aria-label={`Actions for ${data.title}`}
                className="shrink-0 cursor-pointer rounded-md p-1.5 text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              >
                <MoreHorizontal className="size-4" aria-hidden />
              </button>
            )}
          >
            {({ close }) => (
              <>
                <button
                  type="button"
                  role="menuitem"
                  className={menuItemClass}
                  onClick={() => {
                    close();
                    open();
                  }}
                >
                  <SquareArrowOutUpRight className="size-4 text-muted" aria-hidden />
                  Open
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className={menuItemClass}
                  onClick={() => {
                    close();
                    setRenaming(true);
                  }}
                >
                  <Pencil className="size-4 text-muted" aria-hidden />
                  Rename
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className={menuItemClass}
                  onClick={() => {
                    close();
                    void downloadMarkdown();
                  }}
                >
                  <Download className="size-4 text-muted" aria-hidden />
                  Download .md
                </button>

                {data.canDelete ? (
                  <>
                    <div className="my-1 h-px bg-line" aria-hidden />
                    <button
                      type="button"
                      role="menuitem"
                      className={`${menuItemClass} text-red-700 hover:bg-red-50`}
                      onClick={() => {
                        close();
                        setConfirmingDelete(true);
                      }}
                    >
                      <Trash2 className="size-4" aria-hidden />
                      Delete
                    </button>
                  </>
                ) : null}
              </>
            )}
          </DropdownMenu>
        </div>
      </div>

      {confirmingDelete ? (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-black/30 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setConfirmingDelete(false);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby={`delete-${data.id}`}
            className="w-full max-w-sm rounded-xl border border-line bg-white p-6 shadow-xl"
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
                className="cursor-pointer rounded-md border border-line px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={remove}
                disabled={busy}
                className="cursor-pointer rounded-md bg-red-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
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
