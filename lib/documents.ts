import type { Prisma } from "@/lib/generated/prisma/client";

/** An empty TipTap document -- what a brand new document starts as. */
export const EMPTY_DOC = {
  type: "doc",
  content: [{ type: "paragraph" }],
} satisfies Prisma.InputJsonValue;

export const DEFAULT_TITLE = "Untitled document";
