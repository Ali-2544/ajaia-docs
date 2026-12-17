import type { JSONContent } from "@tiptap/react";

/**
 * Export: turn TipTap JSON back into Markdown.
 *
 * Pure and dependency-free, the mirror of lib/import.ts. The same subset
 * round-trips: headings, bold, italic, underline, inline code, bullet and
 * numbered lists, blockquotes, fenced code and horizontal rules.
 */

/** Innermost first, so bold ends up the outermost wrapper. */
const MARK_WRAPPERS = [
  { name: "code", open: "`", close: "`" },
  { name: "underline", open: "<u>", close: "</u>" },
  { name: "italic", open: "_", close: "_" },
  { name: "bold", open: "**", close: "**" },
] as const;

function inlineToMarkdown(nodes: JSONContent[] | undefined): string {
  if (!nodes) return "";

  return nodes
    .map((node) => {
      if (node.type === "hardBreak") return "\n";
      if (node.type !== "text" || !node.text) return "";

      const marks = new Set((node.marks ?? []).map((mark) => mark.type));

      let text = node.text;
      for (const wrapper of MARK_WRAPPERS) {
        if (marks.has(wrapper.name)) {
          text = `${wrapper.open}${text}${wrapper.close}`;
        }
      }

      return text;
    })
    .join("");
}

/** A list item's own blocks, flattened to a single line. */
function listItemToMarkdown(item: JSONContent): string {
  return (item.content ?? [])
    .map((child) => inlineToMarkdown(child.content))
    .filter((line) => line.length > 0)
    .join(" ");
}

function blockToMarkdown(node: JSONContent): string {
  switch (node.type) {
    case "heading": {
      const level = Math.min(Math.max(Number(node.attrs?.level ?? 1), 1), 6);
      return `${"#".repeat(level)} ${inlineToMarkdown(node.content)}`;
    }

    case "bulletList":
      return (node.content ?? [])
        .map((item) => `- ${listItemToMarkdown(item)}`)
        .join("\n");

    case "orderedList": {
      const start = Number(node.attrs?.start ?? 1);
      return (node.content ?? [])
        .map((item, index) => `${start + index}. ${listItemToMarkdown(item)}`)
        .join("\n");
    }

    case "blockquote":
      return (node.content ?? [])
        .map((child) => inlineToMarkdown(child.content))
        .flatMap((line) => line.split("\n"))
        .map((line) => `> ${line}`.trimEnd())
        .join("\n");

    case "codeBlock": {
      const language = typeof node.attrs?.language === "string" ? node.attrs.language : "";
      const body = (node.content ?? []).map((child) => child.text ?? "").join("");
      return `\`\`\`${language}\n${body}\n\`\`\``;
    }

    case "horizontalRule":
      return "---";

    case "paragraph":
    default:
      return inlineToMarkdown(node.content);
  }
}

/** TipTap document -> Markdown, ending in a single newline. */
export function documentToMarkdown(document: JSONContent | null | undefined): string {
  const blocks = document?.content ?? [];

  const body = blocks
    .map(blockToMarkdown)
    .filter((block) => block.trim().length > 0)
    .join("\n\n")
    .trim();

  return body.length > 0 ? `${body}\n` : "";
}

/** A safe download filename: "Q4 Plan" + "md" -> "Q4 Plan.md". */
export function downloadFilename(title: string, extension: string): string {
  const safe = title
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

  return `${safe.length > 0 ? safe : "document"}.${extension}`;
}

/* -------------------------------------------------------------------------- */
/* Previews                                                                   */
/* -------------------------------------------------------------------------- */

/** All text inside a node, marks and nesting ignored. */
function plainText(node: JSONContent): string {
  if (node.type === "text") return node.text ?? "";
  return (node.content ?? []).map(plainText).join("");
}

/**
 * The first lines of a document, for the dashboard card thumbnail.
 * List items are prefixed with a bullet so the shape reads at small size.
 */
export function documentPreviewLines(
  document: JSONContent | null | undefined,
  max = 6,
): string[] {
  const lines: string[] = [];

  for (const block of document?.content ?? []) {
    if (lines.length >= max) break;

    if (block.type === "bulletList" || block.type === "orderedList") {
      for (const item of block.content ?? []) {
        if (lines.length >= max) break;
        const text = plainText(item).trim();
        if (text.length > 0) lines.push(`\u2022 ${text}`);
      }
      continue;
    }

    if (block.type === "horizontalRule") continue;

    const text = plainText(block).trim();
    if (text.length > 0) lines.push(text);
  }

  return lines;
}
