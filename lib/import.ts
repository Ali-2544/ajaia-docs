import type { JSONContent } from "@tiptap/react";

/**
 * File import: turn an uploaded .txt or .md file into TipTap JSON.
 *
 * Pure and dependency-free on purpose: no filesystem, no network, no Prisma.
 * The route reads the upload and hands the decoded text here; everything below
 * is a string-in / JSON-out transform, which is what makes it testable.
 */

export const MAX_FILE_BYTES = 1024 * 1024; // 1 MB

export const SUPPORTED_EXTENSIONS = [".txt", ".md", ".markdown", ".docx"] as const;

/** What the UI tells the user. */
export const SUPPORTED_LABEL = "Supported: .txt, .md, .docx (max 1 MB)";

export type ImportErrorCode =
  | "unsupported-type"
  | "too-large"
  | "empty"
  | "missing-file"
  | "unreadable";

export class ImportError extends Error {
  constructor(
    readonly code: ImportErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ImportError";
  }
}

export type ImportInput = {
  filename: string;
  /** Byte length of the upload. */
  size: number;
  /** Decoded file contents. */
  text: string;
};

export type ImportedDocument = {
  title: string;
  content: JSONContent;
};

/** Lower-cased extension including the dot, or "" when there is none. */
export function fileExtension(filename: string): string {
  const dot = filename.lastIndexOf(".");
  if (dot <= 0) return "";
  return filename.slice(dot).toLowerCase();
}

export function isSupported(filename: string): boolean {
  return (SUPPORTED_EXTENSIONS as readonly string[]).includes(fileExtension(filename));
}

/** "Meeting notes.md" -> "Meeting notes". Falls back to a default title. */
export function titleFromFilename(filename: string): string {
  const base = filename.split(/[\\/]/).pop() ?? filename;
  const extension = fileExtension(base);
  const stem = (extension ? base.slice(0, -extension.length) : base).trim();
  return stem.length > 0 ? stem.slice(0, 200) : "Imported document";
}

/* -------------------------------------------------------------------------- */
/* Inline marks                                                               */
/* -------------------------------------------------------------------------- */

type MarkName = "bold" | "italic" | "code";

/** Markdown backslash escapes, e.g. `\*` or `\.` -- mammoth emits these. */
const ESCAPE = /\\([!-/:-@[-`{-~])/;

const INLINE_RULES: { pattern: RegExp; mark: MarkName; parseInner: boolean }[] = [
  // Code first: its contents are literal and must not be parsed for emphasis.
  { pattern: /`([^`\n]+)`/, mark: "code", parseInner: false },
  { pattern: /\*\*([^*\n]+)\*\*/, mark: "bold", parseInner: true },
  { pattern: /__([^_\n]+)__/, mark: "bold", parseInner: true },
  { pattern: /\*([^*\n]+)\*/, mark: "italic", parseInner: true },
  { pattern: /_([^_\n]+)_/, mark: "italic", parseInner: true },
];

function textNode(text: string, marks: MarkName[]): JSONContent | null {
  if (text.length === 0) return null;
  const node: JSONContent = { type: "text", text };
  if (marks.length > 0) node.marks = marks.map((type) => ({ type }));
  return node;
}

/**
 * Parse `**bold**`, `_italic_` and `` `code` `` into marked text nodes.
 * The earliest match wins, so `**x**` beats the single-asterisk rule.
 */
function parseInline(source: string, inherited: MarkName[] = []): JSONContent[] {
  if (source.length === 0) return [];

  // An escape wins any tie, so `\*` never opens emphasis.
  const escape = ESCAPE.exec(source);

  let best: { index: number; length: number; inner: string; mark: MarkName; parseInner: boolean } | null = null;

  for (const rule of INLINE_RULES) {
    const match = rule.pattern.exec(source);
    if (!match || match.index === undefined) continue;
    if (best === null || match.index < best.index) {
      best = {
        index: match.index,
        length: match[0].length,
        inner: match[1],
        mark: rule.mark,
        parseInner: rule.parseInner,
      };
    }
  }

  if (escape && (best === null || escape.index <= best.index)) {
    const nodes: JSONContent[] = [];
    const before = textNode(source.slice(0, escape.index), inherited);
    if (before) nodes.push(before);
    const literal = textNode(escape[1], inherited);
    if (literal) nodes.push(literal);
    nodes.push(...parseInline(source.slice(escape.index + escape[0].length), inherited));
    return nodes;
  }

  if (!best) {
    const node = textNode(source, inherited);
    return node ? [node] : [];
  }

  const nodes: JSONContent[] = [];

  const before = textNode(source.slice(0, best.index), inherited);
  if (before) nodes.push(before);

  const marks = inherited.includes(best.mark) ? inherited : [...inherited, best.mark];
  if (best.parseInner) {
    nodes.push(...parseInline(best.inner, marks));
  } else {
    const node = textNode(best.inner, marks);
    if (node) nodes.push(node);
  }

  nodes.push(...parseInline(source.slice(best.index + best.length), inherited));

  return nodes;
}

/** Adjacent text nodes carrying the same marks read better as one node. */
function mergeText(nodes: JSONContent[]): JSONContent[] {
  const merged: JSONContent[] = [];

  for (const node of nodes) {
    const previous = merged[merged.length - 1];
    if (
      previous &&
      previous.type === "text" &&
      node.type === "text" &&
      JSON.stringify(previous.marks ?? null) === JSON.stringify(node.marks ?? null)
    ) {
      previous.text = `${previous.text ?? ""}${node.text ?? ""}`;
      continue;
    }
    merged.push(node);
  }

  return merged;
}

/** Inline markdown -> text nodes, escapes resolved and runs merged. */
function inlineContent(text: string): JSONContent[] {
  return mergeText(parseInline(text));
}

function paragraph(text: string): JSONContent {
  const content = inlineContent(text);
  return content.length > 0 ? { type: "paragraph", content } : { type: "paragraph" };
}

function listItem(text: string): JSONContent {
  return { type: "listItem", content: [paragraph(text)] };
}

/* -------------------------------------------------------------------------- */
/* Block parsing                                                              */
/* -------------------------------------------------------------------------- */

function normalize(text: string): string {
  return text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
}

const HEADING = /^(#{1,6})\s+(.*)$/;
const BULLET = /^[-*+]\s+(.*)$/;
const ORDERED = /^(\d{1,9})[.)]\s+(.*)$/;
const QUOTE = /^>\s?(.*)$/;
const RULE = /^(?:-{3,}|\*{3,}|_{3,})\s*$/;
const FENCE = /^```(\S*)\s*$/;

/** Markdown subset -> TipTap JSON: headings, emphasis, lists, quotes, code, rules. */
export function markdownToTipTap(markdown: string): JSONContent {
  const lines = normalize(markdown).split("\n");
  const blocks: JSONContent[] = [];

  let paragraphLines: string[] = [];
  let quoteLines: string[] = [];

  function flushParagraph() {
    if (paragraphLines.length === 0) return;
    blocks.push(paragraph(paragraphLines.join(" ").trim()));
    paragraphLines = [];
  }

  function flushQuote() {
    if (quoteLines.length === 0) return;
    blocks.push({ type: "blockquote", content: [paragraph(quoteLines.join(" ").trim())] });
    quoteLines = [];
  }

  function flush() {
    flushParagraph();
    flushQuote();
  }

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];

    const fence = FENCE.exec(line);
    if (fence) {
      flush();
      const code: string[] = [];
      index++;
      while (index < lines.length && !/^```/.test(lines[index])) {
        code.push(lines[index]);
        index++;
      }
      const node: JSONContent = {
        type: "codeBlock",
        attrs: { language: fence[1] || null },
      };
      if (code.length > 0) node.content = [{ type: "text", text: code.join("\n") }];
      blocks.push(node);
      continue;
    }

    if (line.trim().length === 0) {
      flush();
      continue;
    }

    if (RULE.test(line)) {
      flush();
      blocks.push({ type: "horizontalRule" });
      continue;
    }

    const heading = HEADING.exec(line);
    if (heading) {
      flush();
      const content = inlineContent(heading[2].trim());
      const node: JSONContent = {
        type: "heading",
        attrs: { level: Math.min(heading[1].length, 6) },
      };
      if (content.length > 0) node.content = content;
      blocks.push(node);
      continue;
    }

    const quote = QUOTE.exec(line);
    if (quote) {
      flushParagraph();
      quoteLines.push(quote[1]);
      continue;
    }

    const bullet = BULLET.exec(line);
    if (bullet) {
      flush();
      const items: JSONContent[] = [listItem(bullet[1].trim())];
      while (index + 1 < lines.length) {
        const next = BULLET.exec(lines[index + 1]);
        if (!next) break;
        items.push(listItem(next[1].trim()));
        index++;
      }
      blocks.push({ type: "bulletList", content: items });
      continue;
    }

    const ordered = ORDERED.exec(line);
    if (ordered) {
      flush();
      const start = Number.parseInt(ordered[1], 10);
      const items: JSONContent[] = [listItem(ordered[2].trim())];
      while (index + 1 < lines.length) {
        const next = ORDERED.exec(lines[index + 1]);
        if (!next) break;
        items.push(listItem(next[2].trim()));
        index++;
      }
      blocks.push({ type: "orderedList", attrs: { start }, content: items });
      continue;
    }

    flushQuote();
    paragraphLines.push(line.trim());
  }

  flush();

  return { type: "doc", content: blocks };
}

/** Plain text -> TipTap JSON. Blank lines split paragraphs; single newlines break lines. */
export function plainTextToTipTap(text: string): JSONContent {
  const chunks = normalize(text).split(/\n{2,}/);
  const blocks: JSONContent[] = [];

  for (const chunk of chunks) {
    const lines = chunk.split("\n").filter((line) => line.trim().length > 0);
    if (lines.length === 0) continue;

    const content: JSONContent[] = [];
    lines.forEach((line, index) => {
      if (index > 0) content.push({ type: "hardBreak" });
      const node = textNode(line.trim(), []);
      if (node) content.push(node);
    });

    blocks.push(content.length > 0 ? { type: "paragraph", content } : { type: "paragraph" });
  }

  return { type: "doc", content: blocks };
}

/* -------------------------------------------------------------------------- */
/* Entry point                                                                */
/* -------------------------------------------------------------------------- */

/** Validate the upload's name and size. Throws `ImportError` when unusable. */
export function assertImportable(filename: string, size: number): void {
  if (!isSupported(filename)) {
    throw new ImportError(
      "unsupported-type",
      `That file type isn't supported. ${SUPPORTED_LABEL}`,
    );
  }

  if (size > MAX_FILE_BYTES) {
    throw new ImportError("too-large", "That file is larger than 1 MB.");
  }
}

/** Validate and convert an upload into a document ready to be created. */
export function importDocument({ filename, size, text }: ImportInput): ImportedDocument {
  assertImportable(filename, size);

  if (text.trim().length === 0) {
    throw new ImportError("empty", "That file is empty.");
  }

  const content =
    fileExtension(filename) === ".txt"
      ? plainTextToTipTap(text)
      : markdownToTipTap(text);

  if (!Array.isArray(content.content) || content.content.length === 0) {
    throw new ImportError("empty", "That file is empty.");
  }

  return { title: titleFromFilename(filename), content };
}
