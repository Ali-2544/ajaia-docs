import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";

/**
 * Mock auth: a deliberate scope cut. The session is just the user's id in an
 * httpOnly cookie -- there is no password, and anyone can pick any seeded user
 * from /login. Swap this module for a real provider later; nothing else in the
 * app reads the cookie directly.
 */
export const SESSION_COOKIE = "docs_user_id";

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
};

/** The logged-in user, or null. Returns null for a stale/forged cookie too. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const store = await cookies();
  const userId = store.get(SESSION_COOKIE)?.value;

  if (!userId) return null;

  return prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true },
  });
}

/** For pages: the logged-in user, or a redirect to /login. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
