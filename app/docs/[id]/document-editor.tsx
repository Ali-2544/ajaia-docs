"use client";

import Underline from "@tiptap/extension-underline";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import type { Editor, JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { ShareButton } from "@/components/share-button";
import type { PersonWithAccess } from "@/lib/documents";

const AUTOSAVE_DELAY_MS = 1000;

type SaveStatus = "idle" | "saving" | "saved" | "error";

type UpdatePayload = {
  title?: string;
  content?: JSONContent;
};

export function DocumentEditor({
  documentId,
  initialTitle,
  initialContent,
  role,
  ownerName,
  people,
}: {
  documentId: string;
  initialTitle: string;
  initialContent: JSONContent;
  role: "owner" | "shared";
  ownerName: string;
  people: PersonWithAccess[];
}) {
  const [title, setTitle] = useState(initialTitle);
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const savedTitle = useRef(initialTitle);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingContent = useRef<JSONContent | null>(null);
  const latestRequest = useRef(0);

  /** PATCH the document. Only the newest request may set the status. */
  const save = useCallback(
    async (payload: UpdatePayload): Promise<boolean> => {
      const requestId = ++latestRequest.current;
      setStatus("saving");

      try {
        const response = await fetch(`/api/documents/${documentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.error ?? "Could not save your changes");
        }

        if (requestId === latestRequest.current) {
          setStatus("saved");
          setErrorMessage(null);
        }
        return true;
      } catch (cause) {
        if (requestId === latestRequest.current) {
          setStatus("error");
          setErrorMessage(
            cause instanceof Error ? cause.message : "Could not save your changes",
          );
        }
        return false;
      }
    },
    [documentId],
  );

  /** Debounced content autosave: the last edit within 1s wins. */
  const scheduleContentSave = useCallback(
    (content: JSONContent) => {
      pendingContent.current = content;
      setStatus("saving");

      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = null;
        const next = pendingContent.current;
        pendingContent.current = null;
        if (next) void save({ content: next });
      }, AUTOSAVE_DELAY_MS);
    },
    [save],
  );

  // If the page goes away mid-debounce, flush the pending edit rather than lose it.
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
      const next = pendingContent.current;
      if (!next) return;

      void fetch(`/api/documents/${documentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: next }),
        keepalive: true,
      }).catch(() => undefined);
    };
  }, [documentId]);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      // StarterKit bundles underline in v3; disable it so the explicit
      // extension below is the only one registered.
      StarterKit.configure({ underline: false }),
      Underline,
    ],
    content: initialContent,
    editorProps: {
      attributes: {
        class: "doc-content min-h-[55vh] text-[15px] text-ink",
      },
    },
    onUpdate: ({ editor: instance }) => scheduleContentSave(instance.getJSON()),
  });

  function commitTitle() {
    const trimmed = title.trim();

    if (trimmed.length === 0) {
      setTitle(savedTitle.current);
      setStatus("error");
      setErrorMessage("Title can't be empty");
      return;
    }

    setTitle(trimmed);
    if (trimmed === savedTitle.current) return;

    void save({ title: trimmed }).then((ok) => {
      if (ok) savedTitle.current = trimmed;
    });
  }

  return (
    <>
      <div className="border-b border-line bg-white">
        <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <Link
            href="/"
            className="shrink-0 text-sm font-medium text-accent hover:underline"
          >
            ← Back to documents
          </Link>

          <input
            value={title}
            maxLength={200}
            aria-label="Document title"
            onChange={(event) => setTitle(event.target.value)}
            onBlur={commitTitle}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.blur();
              }
              if (event.key === "Escape") {
                setTitle(savedTitle.current);
                event.currentTarget.blur();
              }
            }}
            className="min-w-0 flex-1 rounded-md border border-transparent px-2 py-1 text-lg font-medium text-ink transition hover:border-line focus:border-accent focus:outline-none"
          />

          <SaveIndicator status={status} message={errorMessage} />

          {role === "owner" ? (
            <ShareButton documentId={documentId} initialPeople={people} />
          ) : (
            <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent">
              Shared with you by {ownerName}
            </span>
          )}
        </div>

        <div className="mx-auto w-full max-w-3xl px-4 pb-3">
          <Toolbar editor={editor} />
        </div>
      </div>

      <main className="flex-1 px-4 py-8">
        <div className="mx-auto w-full max-w-3xl rounded-sm border border-line bg-white px-12 py-14 shadow-sm">
          {editor ? <EditorContent editor={editor} /> : <EditorSkeleton />}
        </div>
      </main>
    </>
  );
}

/** Shown for the one render before TipTap mounts on the client. */
function EditorSkeleton() {
  return (
    <div className="min-h-[55vh] animate-pulse" aria-hidden>
      <div className="h-7 w-2/5 rounded bg-canvas" />
      <div className="mt-6 h-4 w-full rounded bg-canvas" />
      <div className="mt-3 h-4 w-11/12 rounded bg-canvas" />
      <div className="mt-3 h-4 w-4/5 rounded bg-canvas" />
      <div className="mt-6 h-4 w-full rounded bg-canvas" />
      <div className="mt-3 h-4 w-3/5 rounded bg-canvas" />
    </div>
  );
}

function SaveIndicator({
  status,
  message,
}: {
  status: SaveStatus;
  message: string | null;
}) {
  if (status === "error") {
    return (
      <span
        role="status"
        className="shrink-0 rounded-md bg-red-50 px-2 py-1 text-xs font-medium text-red-700"
      >
        {message ?? "Could not save"}
      </span>
    );
  }

  return (
    <span role="status" className="shrink-0 text-xs text-muted">
      {status === "saving" ? "Saving…" : "Saved"}
    </span>
  );
}

// `useEditor` with `immediatelyRender: false` yields null on the first render.
type ToolbarEditor = Editor | null;

function Toolbar({ editor }: { editor: ToolbarEditor }) {
  const active = useEditorState({
    editor,
    selector: ({ editor: instance }) =>
      instance
        ? {
            bold: instance.isActive("bold"),
            italic: instance.isActive("italic"),
            underline: instance.isActive("underline"),
            h1: instance.isActive("heading", { level: 1 }),
            h2: instance.isActive("heading", { level: 2 }),
            bulletList: instance.isActive("bulletList"),
            orderedList: instance.isActive("orderedList"),
          }
        : null,
  });

  if (!editor) {
    return <div className="h-9" aria-hidden />;
  }

  const chain = () => editor.chain().focus();

  const groups: { key: string; label: string; title: string; isActive: boolean; run: () => void }[][] = [
    [
      {
        key: "bold",
        label: "B",
        title: "Bold",
        isActive: active?.bold ?? false,
        run: () => chain().toggleBold().run(),
      },
      {
        key: "italic",
        label: "I",
        title: "Italic",
        isActive: active?.italic ?? false,
        run: () => chain().toggleItalic().run(),
      },
      {
        key: "underline",
        label: "U",
        title: "Underline",
        isActive: active?.underline ?? false,
        run: () => chain().toggleUnderline().run(),
      },
    ],
    [
      {
        key: "h1",
        label: "H1",
        title: "Heading 1",
        isActive: active?.h1 ?? false,
        run: () => chain().toggleHeading({ level: 1 }).run(),
      },
      {
        key: "h2",
        label: "H2",
        title: "Heading 2",
        isActive: active?.h2 ?? false,
        run: () => chain().toggleHeading({ level: 2 }).run(),
      },
    ],
    [
      {
        key: "bulletList",
        label: "• List",
        title: "Bullet list",
        isActive: active?.bulletList ?? false,
        run: () => chain().toggleBulletList().run(),
      },
      {
        key: "orderedList",
        label: "1. List",
        title: "Numbered list",
        isActive: active?.orderedList ?? false,
        run: () => chain().toggleOrderedList().run(),
      },
    ],
  ];

  return (
    <div className="flex flex-wrap items-center gap-1 rounded-lg bg-canvas px-2 py-1.5">
      {groups.map((group, index) => (
        <div key={group[0].key} className="flex items-center gap-1">
          {index > 0 ? <span className="mx-1 h-5 w-px bg-line" aria-hidden /> : null}
          {group.map((button) => (
            <button
              key={button.key}
              type="button"
              title={button.title}
              aria-label={button.title}
              aria-pressed={button.isActive}
              onClick={button.run}
              className={[
                "cursor-pointer rounded px-2.5 py-1 text-sm transition",
                button.key === "bold" ? "font-bold" : "",
                button.key === "italic" ? "italic" : "",
                button.key === "underline" ? "underline" : "",
                button.isActive
                  ? "bg-accent-soft text-accent"
                  : "text-muted hover:bg-white hover:text-ink",
              ].join(" ")}
            >
              {button.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
