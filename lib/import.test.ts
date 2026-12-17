import { describe, expect, it } from "vitest";

import {
  ImportError,
  importDocument,
  markdownToTipTap,
  plainTextToTipTap,
  titleFromFilename,
} from "./import";

const md = (source: string) => markdownToTipTap(source).content ?? [];

describe("markdownToTipTap", () => {
  it("converts ATX headings to heading nodes with the right level", () => {
    expect(md("# Title\n\n## Subtitle")).toEqual([
      { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Title" }] },
      { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Subtitle" }] },
    ]);
  });

  it("converts bold and italic to marks", () => {
    expect(md("Plain **bold** and _italic_ here.")).toEqual([
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Plain " },
          { type: "text", text: "bold", marks: [{ type: "bold" }] },
          { type: "text", text: " and " },
          { type: "text", text: "italic", marks: [{ type: "italic" }] },
          { type: "text", text: " here." },
        ],
      },
    ]);
  });

  it("prefers bold over italic for double asterisks", () => {
    expect(md("**bold**")).toEqual([
      {
        type: "paragraph",
        content: [{ type: "text", text: "bold", marks: [{ type: "bold" }] }],
      },
    ]);
  });

  it("nests marks for bold inside italic", () => {
    expect(md("_outer **inner** _")).toEqual([
      {
        type: "paragraph",
        content: [
          { type: "text", text: "outer ", marks: [{ type: "italic" }] },
          { type: "text", text: "inner", marks: [{ type: "italic" }, { type: "bold" }] },
          { type: "text", text: " ", marks: [{ type: "italic" }] },
        ],
      },
    ]);
  });

  it("does not parse emphasis inside inline code", () => {
    expect(md("`a **b** c`")).toEqual([
      {
        type: "paragraph",
        content: [{ type: "text", text: "a **b** c", marks: [{ type: "code" }] }],
      },
    ]);
  });

  it("converts a bullet list to bulletList > listItem > paragraph", () => {
    expect(md("- one\n- two")).toEqual([
      {
        type: "bulletList",
        content: [
          { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "one" }] }] },
          { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "two" }] }] },
        ],
      },
    ]);
  });

  it("converts a numbered list and keeps its start", () => {
    expect(md("2. two\n3. three")).toEqual([
      {
        type: "orderedList",
        attrs: { start: 2 },
        content: [
          { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "two" }] }] },
          { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "three" }] }] },
        ],
      },
    ]);
  });

  it("keeps marks inside list items", () => {
    expect(md("- a **b**")).toEqual([
      {
        type: "bulletList",
        content: [
          {
            type: "listItem",
            content: [
              {
                type: "paragraph",
                content: [
                  { type: "text", text: "a " },
                  { type: "text", text: "b", marks: [{ type: "bold" }] },
                ],
              },
            ],
          },
        ],
      },
    ]);
  });

  it("handles blockquotes, fenced code and horizontal rules", () => {
    expect(md("> quoted\n\n```js\nconst a = 1;\n```\n\n---")).toEqual([
      {
        type: "blockquote",
        content: [{ type: "paragraph", content: [{ type: "text", text: "quoted" }] }],
      },
      {
        type: "codeBlock",
        attrs: { language: "js" },
        content: [{ type: "text", text: "const a = 1;" }],
      },
      { type: "horizontalRule" },
    ]);
  });

  it("joins wrapped lines into a single paragraph", () => {
    expect(md("one\ntwo\n\nthree")).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "one two" }] },
      { type: "paragraph", content: [{ type: "text", text: "three" }] },
    ]);
  });

  it("produces a doc node", () => {
    expect(markdownToTipTap("# Hi").type).toBe("doc");
  });
});

describe("plainTextToTipTap", () => {
  it("splits paragraphs on blank lines and keeps line breaks", () => {
    expect(plainTextToTipTap("one\ntwo\n\nthree").content).toEqual([
      {
        type: "paragraph",
        content: [
          { type: "text", text: "one" },
          { type: "hardBreak" },
          { type: "text", text: "two" },
        ],
      },
      { type: "paragraph", content: [{ type: "text", text: "three" }] },
    ]);
  });

  it("does not treat markdown syntax as formatting", () => {
    expect(plainTextToTipTap("**not bold**").content).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "**not bold**" }] },
    ]);
  });
});

describe("titleFromFilename", () => {
  it("strips the extension", () => {
    expect(titleFromFilename("Meeting notes.md")).toBe("Meeting notes");
    expect(titleFromFilename("report.final.txt")).toBe("report.final");
  });

  it("falls back when there is no stem", () => {
    expect(titleFromFilename(".md")).toBe(".md");
    expect(titleFromFilename("   .txt")).toBe("Imported document");
  });
});

describe("importDocument", () => {
  it("imports markdown with a title taken from the filename", () => {
    const result = importDocument({ filename: "Plan.md", size: 10, text: "# Plan" });
    expect(result.title).toBe("Plan");
    expect(result.content.content?.[0]).toMatchObject({ type: "heading" });
  });

  it("rejects an unsupported file type", () => {
    expect(() =>
      importDocument({ filename: "photo.png", size: 10, text: "x" }),
    ).toThrowError(ImportError);

    try {
      importDocument({ filename: "photo.png", size: 10, text: "x" });
      expect.unreachable();
    } catch (error) {
      expect((error as ImportError).code).toBe("unsupported-type");
    }
  });

  it("rejects a file with no extension", () => {
    expect(() => importDocument({ filename: "README", size: 10, text: "x" })).toThrowError(
      ImportError,
    );
  });

  it("rejects a file over 1 MB", () => {
    try {
      importDocument({ filename: "big.md", size: 1024 * 1024 + 1, text: "x" });
      expect.unreachable();
    } catch (error) {
      expect((error as ImportError).code).toBe("too-large");
    }
  });

  it("rejects an empty file", () => {
    try {
      importDocument({ filename: "empty.md", size: 0, text: "   \n  " });
      expect.unreachable();
    } catch (error) {
      expect((error as ImportError).code).toBe("empty");
    }
  });

  it("treats .txt as plain text, not markdown", () => {
    const result = importDocument({ filename: "notes.txt", size: 10, text: "# not a heading" });
    expect(result.content.content?.[0]).toEqual({
      type: "paragraph",
      content: [{ type: "text", text: "# not a heading" }],
    });
  });
});

describe("markdown escapes", () => {
  it("resolves backslash escapes without creating marks", () => {
    // mammoth's markdown writer escapes punctuation like this.
    expect(md("Plain then __bold__ then *italic*\\.")).toEqual([
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Plain then " },
          { type: "text", text: "bold", marks: [{ type: "bold" }] },
          { type: "text", text: " then " },
          { type: "text", text: "italic", marks: [{ type: "italic" }] },
          { type: "text", text: "." },
        ],
      },
    ]);
  });

  it("does not open emphasis on an escaped asterisk", () => {
    expect(md("a \\*not italic\\* b")).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "a *not italic* b" }] },
    ]);
  });

  it("merges adjacent runs that carry the same marks", () => {
    expect(md("a\\.b\\.c")).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "a.b.c" }] },
    ]);
  });
});

describe("docx support", () => {
  it("accepts .docx and converts its markdown through the markdown path", () => {
    // The route hands mammoth's markdown output to importDocument.
    const result = importDocument({
      filename: "Quarterly Report.docx",
      size: 2048,
      text: "# Quarterly Report\n\nPlain then __bold__\\.\n\n- one\n- two\n",
    });

    expect(result.title).toBe("Quarterly Report");
    expect(result.content.content).toEqual([
      {
        type: "heading",
        attrs: { level: 1 },
        content: [{ type: "text", text: "Quarterly Report" }],
      },
      {
        type: "paragraph",
        content: [
          { type: "text", text: "Plain then " },
          { type: "text", text: "bold", marks: [{ type: "bold" }] },
          { type: "text", text: "." },
        ],
      },
      {
        type: "bulletList",
        content: [
          { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "one" }] }] },
          { type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "two" }] }] },
        ],
      },
    ]);
  });
});
