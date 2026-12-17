/**
 * Access control for documents.
 *
 * Pure and dependency-free on purpose: no Prisma, no request context, no I/O.
 * Callers load the document and its shares, then ask this module what the user
 * is allowed to be. Every API route that reads or writes a document goes
 * through `canAccess` and returns 403 when it yields `null`.
 */

export type AccessRole = "owner" | "shared";

/** The minimum a document must expose to be access-checked. */
export type AccessDocument = {
  id: string;
  ownerId: string;
};

/** The minimum a share row must expose to be access-checked. */
export type AccessShare = {
  documentId: string;
  userId: string;
};

/**
 * Resolve a user's role on a document.
 *
 * - `"owner"`  -> the user owns it (read, write, delete)
 * - `"shared"` -> the document is shared with the user (read, write)
 * - `null`     -> no access; callers must respond 403
 *
 * `shares` may contain rows for other documents; they are filtered by id.
 */
export function canAccess(
  doc: AccessDocument | null | undefined,
  userId: string | null | undefined,
  shares: readonly AccessShare[] = [],
): AccessRole | null {
  if (!doc || !userId) return null;

  if (doc.ownerId === userId) return "owner";

  const isShared = shares.some(
    (share) => share.documentId === doc.id && share.userId === userId,
  );

  return isShared ? "shared" : null;
}

/** Convenience guard: may this user delete the document? Owners only. */
export function canDelete(role: AccessRole | null): boolean {
  return role === "owner";
}
