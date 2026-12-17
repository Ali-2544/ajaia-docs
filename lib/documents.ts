import type { Prisma } from "@/lib/generated/prisma/client";

import { prisma } from "@/lib/prisma";

/** An empty TipTap document -- what a brand new document starts as. */
export const EMPTY_DOC = {
  type: "doc",
  content: [{ type: "paragraph" }],
} satisfies Prisma.InputJsonValue;

export const DEFAULT_TITLE = "Untitled document";

/** Load a document with everything `canAccess` and the share dialog need. */
export function loadDocumentWithAccess(id: string) {
  return prisma.document.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      shares: {
        orderBy: { createdAt: "asc" },
        select: {
          documentId: true,
          userId: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true } },
        },
      },
    },
  });
}

export type DocumentWithAccess = NonNullable<
  Awaited<ReturnType<typeof loadDocumentWithAccess>>
>;

export type PersonWithAccess = {
  userId: string;
  name: string;
  email: string;
  role: "owner" | "shared";
};

/** Everyone who can open the document: the owner first, then shared users. */
export function peopleWithAccess(document: DocumentWithAccess): PersonWithAccess[] {
  return [
    {
      userId: document.owner.id,
      name: document.owner.name,
      email: document.owner.email,
      role: "owner",
    },
    ...document.shares.map((share) => ({
      userId: share.user.id,
      name: share.user.name,
      email: share.user.email,
      role: "shared" as const,
    })),
  ];
}
