import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import { logIn } from "./actions";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const existing = await getCurrentUser();
  if (existing) redirect("/");

  const { error } = await searchParams;

  const users = await prisma.user.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true },
  });

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-lg border border-line bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-ink">Docs Lite</h1>
        <p className="mt-1 text-sm text-muted">
          Mock sign-in. Pick one of the seeded users.
        </p>

        {error ? (
          <p className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            That user no longer exists. Pick another.
          </p>
        ) : null}

        <p className="mt-6 text-xs font-medium tracking-wide text-muted uppercase">
          Log in as
        </p>

        <ul className="mt-2 flex flex-col gap-2">
          {users.map((user) => (
            <li key={user.id}>
              <form action={logIn}>
                <input type="hidden" name="userId" value={user.id} />
                <button
                  type="submit"
                  className="flex w-full cursor-pointer items-center gap-3 rounded-md border border-line px-3 py-2.5 text-left transition hover:border-accent hover:bg-accent-soft"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white">
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink">{user.name}</span>
                    <span className="block truncate text-xs text-muted">{user.email}</span>
                  </span>
                </button>
              </form>
            </li>
          ))}
        </ul>

        {users.length === 0 ? (
          <p className="mt-4 text-sm text-muted">
            No users yet. Run <code className="font-mono">npx prisma db seed</code>.
          </p>
        ) : null}
      </div>
    </main>
  );
}
