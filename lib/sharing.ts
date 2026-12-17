import type { AccessRole } from "@/lib/access";

/**
 * Sharing rules, kept pure so the ordering of the checks is testable without a
 * database. The routes resolve the caller's role with `canAccess` from
 * lib/access.ts, look up the target user, then ask these functions what to do.
 */

export type ShareProblem = {
  status: 400 | 403 | 404 | 409;
  error: string;
};

export type ShareRequest = {
  /** The caller's role on the document, from `canAccess`. */
  role: AccessRole | null;
  ownerId: string;
  /** The user the email resolved to, or null when there is no such user. */
  targetUserId: string | null;
  alreadyShared: boolean;
};

/** Emails are matched case-insensitively. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Why this share must be refused, or null when it may go ahead. */
export function checkShare({
  role,
  ownerId,
  targetUserId,
  alreadyShared,
}: ShareRequest): ShareProblem | null {
  if (role !== "owner") {
    return { status: 403, error: "Only the owner can share this document" };
  }

  if (!targetUserId) {
    return { status: 404, error: "No user with that email" };
  }

  if (targetUserId === ownerId) {
    return { status: 400, error: "You can't share a document with yourself" };
  }

  if (alreadyShared) {
    return { status: 409, error: "That person already has access" };
  }

  return null;
}

export type UnshareRequest = {
  role: AccessRole | null;
  shareExists: boolean;
};

/** Why this removal must be refused, or null when it may go ahead. */
export function checkUnshare({ role, shareExists }: UnshareRequest): ShareProblem | null {
  if (role !== "owner") {
    return { status: 403, error: "Only the owner can change who has access" };
  }

  if (!shareExists) {
    return { status: 404, error: "That person does not have access to this document" };
  }

  return null;
}
