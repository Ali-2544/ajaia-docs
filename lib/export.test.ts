import { describe, expect, it } from "vitest";

import { documentToMarkdown, downloadFilename } from "./export";
import { markdownToTipTap } from "./import";

describe("documentToMarkdown", () => {
  it("writes headings at the right level", () => {
    expect(
      documentToMarkdown({
        type: "doc",
        content: [
          { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Title" }] },
          { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Sub" }] },
        ],
      }),
    ).toBe("# Title\n\n## Sub\n");
  });

  it("writes bold, italic, underline and code marks", () => {
    expect(
      documentToMarkdown({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: "b", marks: [{ type: "bold" }] },
              { type: "text", text: " " },
              { type: "text", text: "i", marks: [{ type: "italic" }] },
              { type: "text", text: " " },
              { type: "text", text: "u", marks: [{ type: "underline" }] },
              { type: "text", text: " " },
              { type: "text", text: "c", marks: [{ type: "code" }] },
            ],
          },
        ],
      }),
    ).toBe("**b** _i_ <u>u</u> `c`\n");
  });

  it("nests marks with bold outermost", () => {
    expect(
      documentToMarkdown({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: "x", marks: [{ type: "italic" }, { type: "bold" }] },
            ],
          },
        ],
      }),
    ).toBe("**_x_**\n");
  });

  it("writes bullet and numbered lists, keeping the start", () => {
    expect(
      documentToMarkdown({
        type: "doc",
        content: [
          {
            type: "bulletList",
            content: [
              { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "a" }] }] },
              { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "b" }] }] },
            ],
          },
          {
            type: "orderedList",
            attrs: { start: 3 },
            content: [
              { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "c" }] }] },
              { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "d" }] }] },
            ],
          },
        ],
      }),
    ).toBe("- a\n- b\n\n3. c\n4. d\n");
  });

  it("writes blockquotes, fenced code and rules", () => {
    expect(
      documentToMarkdown({
        type: "doc",
        content: [
          { type: "blockquote", content: [{ type: "paragraph", content: [{ type: "text", text: "q" }] }] },
          { type: "codeBlock", attrs: { language: "ts" }, content: [{ type: "text", text: "const a = 1;" }] },
          { type: "horizontalRule" },
        ],
      }),
    ).toBe("> q\n\n```ts\nconst a = 1;\n```\n\n---\n");
  });

  it("turns hard breaks into newlines", () => {
    expect(
      documentToMarkdown({
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: "one" },
              { type: "hardBreak" },
              { type: "text", text: "two" },
            ],
          },
        ],
      }),
    ).toBe("one\ntwo\n");
  });

  it("drops empty paragraphs and handles an empty document", () => {
    expect(documentToMarkdown({ type: "doc", content: [{ type: "paragraph" }] })).toBe("");
    expect(documentToMarkdown(null)).toBe("");
    expect(documentToMarkdown({ type: "doc" })).toBe("");
  });
});

describe("markdown round-trip", () => {
  const source = [
    "# Quarterly Plan",
    "",
    "Some **bold** and _italic_ text.",
    "",
    "## Details",
    "",
    "- first",
    "- second",
    "",
    "1. step one",
    "2. step two",
    "",
    "> a quote",
    "",
    "---",
    "",
  ].join("\n");

  it("markdown -> import -> export returns equivalent markdown", () => {
    expect(documentToMarkdown(markdownToTipTap(source))).toBe(source.trimStart());
  });

  it("is stable across a second pass", () => {
    const once = documentToMarkdown(markdownToTipTap(source));
    expect(documentToMarkdown(markdownToTipTap(once))).toBe(once);
  });

  it("keeps inline code and fenced code through a round-trip", () => {
    const code = "Use `npm ci` first.\n\n```js\nconst a = 1;\n```\n";
    expect(documentToMarkdown(markdownToTipTap(code))).toBe(code);
  });
});

describe("downloadFilename", () => {
  it("appends the extension", () => {
    expect(downloadFilename("Q4 Plan", "md")).toBe("Q4 Plan.md");
  });

  it("replaces characters that are illegal in filenames", () => {
    expect(downloadFilename("a/b:c*d?", "md")).toBe("a-b-c-d-.md");
  });

  it("falls back when the title has nothing usable", () => {
    expect(downloadFilename("   ", "md")).toBe("document.md");
  });
});
