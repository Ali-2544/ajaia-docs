"use client";

import Underline from "@tiptap/extension-underline";
import { Placeholder } from "@tiptap/extensions";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import type { Editor, JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  ArrowLeft,
  Bold,
  Check,
  ChevronDown,
  Download,
  FileDown,
  Italic,
  List,
  ListOrdered,
  Printer,
  Quote,
  Redo2,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { DropdownMenu, menuItemClass } from "@/components/dropdown-menu";
import { ShareButton } from "@/components/share-button";
import { useToast } from "@/components/toast";
import { avatarStyle, initial } from "@/lib/avatar";
import type { PersonWithAccess } from "@/lib/documents";
import { documentToMarkdown, downloadFilename } from "@/lib/export";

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
      Placeholder.configure({ placeholder: "Start writing…" }),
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

  const words = useEditorState({
    editor,
    selector: ({ editor: instance }) => {
      if (!instance) return 0;
      const text = instance.getText().trim();
      return text.length === 0 ? 0 : text.split(/\s+/).length;
    },
  });

  return (
    <>
      <div className="sticky top-14 z-20 border-b border-line/80 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-1.5 rounded-md text-sm font-medium text-accent transition hover:underline focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
          >
            <ArrowLeft className="size-4" aria-hidden />
            <span className="hidden sm:inline">Back to documents</span>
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
            className="min-w-0 flex-1 basis-40 rounded-md border border-transparent px-2 py-1 text-lg font-medium text-ink transition hover:border-line focus:border-accent focus:bg-white focus:outline-none"
          />

          <SaveIndicator status={status} message={errorMessage} />

          <DownloadMenu editor={editor} title={title} />

          <AccessAvatars people={people} />

          {role === "owner" ? (
            <ShareButton documentId={documentId} initialPeople={people} />
          ) : (
            <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent">
              Shared with you by {ownerName}
            </span>
          )}
        </div>

        <div className="mx-auto w-full max-w-4xl px-4 pb-3">
          <Toolbar editor={editor} />
        </div>
      </div>

      <main className="flex-1 px-4 py-8 print:p-0">
        <div className="mx-auto w-full max-w-[816px] rounded-sm border border-line bg-white px-6 py-10 shadow-sm sm:px-[72px] sm:py-[72px] print:max-w-none print:border-0 print:px-0 print:py-0 print:shadow-none">
          {/* Printed output keeps the title; on screen it lives in the bar above. */}
          <h1 className="mb-6 hidden text-3xl font-semibold text-ink print:block">{title}</h1>

          {editor ? <EditorContent editor={editor} /> : <EditorSkeleton />}
        </div>
      </main>

      {/* Word count, Google-Docs style. */}
      <div className="pointer-events-none sticky bottom-0 flex justify-end px-4 pb-4 print:hidden">
        <span className="pointer-events-auto rounded-full border border-line bg-white/95 px-3 py-1 text-xs text-muted shadow-sm backdrop-blur">
          {words} {words === 1 ? "word" : "words"}
        </span>
      </div>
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
    <span role="status" className="flex shrink-0 items-center gap-1 text-xs text-muted">
      {status === "saving" ? (
        "Saving…"
      ) : (
        <>
          Saved <Check className="size-3.5 text-green-600" aria-hidden />
        </>
      )}
    </span>
  );
}

/** The people who can open this document, as overlapping avatars. */
function AccessAvatars({ people }: { people: PersonWithAccess[] }) {
  if (people.length === 0) return null;

  const shown = people.slice(0, 3);
  const extra = people.length - shown.length;

  return (
    <div className="hidden items-center sm:flex" title={people.map((p) => p.name).join(", ")}>
      {shown.map((person) => (
        <span
          key={person.userId}
          aria-hidden
          className={`-ml-1.5 flex size-7 items-center justify-center rounded-full text-[11px] font-semibold text-white ring-2 ring-white first:ml-0 ${avatarStyle(person.name).avatar}`}
        >
          {initial(person.name)}
        </span>
      ))}
      {extra > 0 ? (
        <span className="-ml-1.5 flex size-7 items-center justify-center rounded-full bg-canvas text-[11px] font-semibold text-muted ring-2 ring-white">
          +{extra}
        </span>
      ) : null}
      <span className="sr-only">
        {people.length} {people.length === 1 ? "person has" : "people have"} access
      </span>
    </div>
  );
}

/** Download as Markdown, or print (which is how you get a PDF). */
function DownloadMenu({ editor, title }: { editor: Editor | null; title: string }) {
  const toast = useToast();

  function downloadMarkdown() {
    if (!editor) return;

    try {
      const markdown = documentToMarkdown(editor.getJSON());
      const filename = downloadFilename(title, "md");

      const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
      const link = window.document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);

      toast({ kind: "success", text: `Downloaded ${filename}` });
    } catch {
      toast({ kind: "error", text: "Could not create the Markdown file" });
    }
  }

  return (
    <DropdownMenu
      trigger={({ open, toggle, ref }) => (
        <button
          ref={ref}
          type="button"
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
          className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-line px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
        >
          <Download className="size-4 text-muted" aria-hidden />
          <span className="hidden sm:inline">Download</span>
          <ChevronDown className="size-3.5 text-muted" aria-hidden />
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
              downloadMarkdown();
            }}
          >
            <FileDown className="size-4 text-muted" aria-hidden />
            Markdown (.md)
          </button>
          <button
            type="button"
            role="menuitem"
            className={menuItemClass}
            onClick={() => {
              close();
              // The print stylesheet hides the chrome and prints the page only.
              window.print();
            }}
          >
            <Printer className="size-4 text-muted" aria-hidden />
            PDF (print)
          </button>
        </>
      )}
    </DropdownMenu>
  );
}

type ToolbarButton = {
  key: string;
  label: string;
  icon: typeof Bold;
  isActive?: boolean;
  disabled?: boolean;
  run: () => void;
};

function Toolbar({ editor }: { editor: Editor | null }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: instance }) =>
      instance
        ? {
            bold: instance.isActive("bold"),
            italic: instance.isActive("italic"),
            underline: instance.isActive("underline"),
            strike: instance.isActive("strike"),
            blockquote: instance.isActive("blockquote"),
            bulletList: instance.isActive("bulletList"),
            orderedList: instance.isActive("orderedList"),
            h1: instance.isActive("heading", { level: 1 }),
            h2: instance.isActive("heading", { level: 2 }),
            h3: instance.isActive("heading", { level: 3 }),
            canUndo: instance.can().undo(),
            canRedo: instance.can().redo(),
          }
        : null,
  });

  if (!editor) {
    return <div className="h-10 rounded-lg bg-canvas" aria-hidden />;
  }

  const chain = () => editor.chain().focus();

  const groups: ToolbarButton[][] = [
    [
      {
        key: "undo",
        label: "Undo",
        icon: Undo2,
        disabled: !(state?.canUndo ?? false),
        run: () => chain().undo().run(),
      },
      {
        key: "redo",
        label: "Redo",
        icon: Redo2,
        disabled: !(state?.canRedo ?? false),
        run: () => chain().redo().run(),
      },
    ],
    [
      {
        key: "bold",
        label: "Bold",
        icon: Bold,
        isActive: state?.bold,
        run: () => chain().toggleBold().run(),
      },
      {
        key: "italic",
        label: "Italic",
        icon: Italic,
        isActive: state?.italic,
        run: () => chain().toggleItalic().run(),
      },
      {
        key: "underline",
        label: "Underline",
        icon: UnderlineIcon,
        isActive: state?.underline,
        run: () => chain().toggleUnderline().run(),
      },
      {
        key: "strike",
        label: "Strikethrough",
        icon: Strikethrough,
        isActive: state?.strike,
        run: () => chain().toggleStrike().run(),
      },
    ],
    [
      {
        key: "blockquote",
        label: "Blockquote",
        icon: Quote,
        isActive: state?.blockquote,
        run: () => chain().toggleBlockquote().run(),
      },
    ],
    [
      {
        key: "bulletList",
        label: "Bullet list",
        icon: List,
        isActive: state?.bulletList,
        run: () => chain().toggleBulletList().run(),
      },
      {
        key: "orderedList",
        label: "Numbered list",
        icon: ListOrdered,
        isActive: state?.orderedList,
        run: () => chain().toggleOrderedList().run(),
      },
    ],
  ];

  const currentStyle = state?.h1
    ? "Heading 1"
    : state?.h2
      ? "Heading 2"
      : state?.h3
        ? "Heading 3"
        : "Normal text";

  return (
    <div className="flex flex-wrap items-center gap-0.5 rounded-lg bg-canvas px-1.5 py-1">
      <TextStyleMenu editor={editor} current={currentStyle} />
      <span className="mx-1.5 h-5 w-px bg-line" aria-hidden />

      {groups.map((group, index) => (
        <div key={group[0].key} className="flex items-center gap-0.5">
          {index > 0 ? <span className="mx-1.5 h-5 w-px bg-line" aria-hidden /> : null}

          {group.map(({ key, label, icon: Icon, isActive, disabled, run }) => (
            <button
              key={key}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={isActive ?? undefined}
              disabled={disabled}
              onClick={run}
              className={[
                "cursor-pointer rounded-md p-1.5 transition focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40",
                isActive
                  ? "bg-accent-soft text-accent"
                  : "text-muted hover:bg-white hover:text-ink",
              ].join(" ")}
            >
              <Icon className="size-4" aria-hidden />
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Normal text / Heading 1-3, like the Google Docs style picker. */
function TextStyleMenu({ editor, current }: { editor: Editor; current: string }) {
  const options: { label: string; className: string; run: () => void }[] = [
    {
      label: "Normal text",
      className: "text-sm",
      run: () => editor.chain().focus().setParagraph().run(),
    },
    {
      label: "Heading 1",
      className: "text-xl font-semibold",
      run: () => editor.chain().focus().setHeading({ level: 1 }).run(),
    },
    {
      label: "Heading 2",
      className: "text-lg font-semibold",
      run: () => editor.chain().focus().setHeading({ level: 2 }).run(),
    },
    {
      label: "Heading 3",
      className: "text-base font-semibold",
      run: () => editor.chain().focus().setHeading({ level: 3 }).run(),
    },
  ];

  return (
    <DropdownMenu
      align="left"
      width="w-48"
      trigger={({ open, toggle, ref }) => (
        <button
          ref={ref}
          type="button"
          onClick={toggle}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="Text style"
          className="flex min-w-[7.5rem] cursor-pointer items-center justify-between gap-1 rounded-md px-2 py-1.5 text-sm text-ink transition-colors hover:bg-white focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
        >
          <span className="truncate">{current}</span>
          <ChevronDown className="size-3.5 shrink-0 text-muted" aria-hidden />
        </button>
      )}
    >
      {({ close }) => (
        <>
          {options.map((option) => (
            <button
              key={option.label}
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                option.run();
              }}
              className={[
                menuItemClass,
                option.className,
                current === option.label ? "bg-accent-soft text-accent" : "",
              ].join(" ")}
            >
              {option.label}
            </button>
          ))}
        </>
      )}
    </DropdownMenu>
  );
}
