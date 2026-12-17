"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { SESSION_COOKIE } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const THIRTY_DAYS = 60 * 60 * 24 * 30;

/** Mock login: trust the picked user id, as long as it is a real user. */
export async function logIn(formData: FormData) {
  const userId = String(formData.get("userId") ?? "");

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  if (!user) redirect("/login?error=unknown-user");

  const store = await cookies();
  store.set(SESSION_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: THIRTY_DAYS,
  });

  redirect("/");
}

/** Clear the session and go back to the picker. */
export async function logOut() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/login");
}
