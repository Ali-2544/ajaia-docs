import mammoth from "mammoth";

/**
 * mammoth ships a markdown writer, but does not declare it in its typings
 * (upstream documents it as unofficial). Keeping the cast here means the rest
 * of the import path stays fully typed.
 */
type MarkdownCapableMammoth = {
  convertToMarkdown: (input: { buffer: Buffer }) => Promise<{ value: string }>;
};

/**
 * Word document -> markdown. mammoth emits exactly the subset lib/import.ts
 * understands: ATX headings, `__bold__`, `*italic*` and lists.
 */
export async function docxToMarkdown(buffer: Buffer): Promise<string> {
  const { value } = await (mammoth as unknown as MarkdownCapableMammoth).convertToMarkdown({
    buffer,
  });

  return value;
}
