import Link from "next/link";
import type { ReactNode } from "react";

import { logOut } from "@/app/login/actions";
import type { CurrentUser } from "@/lib/auth";

/** App bar: brand on the left, current user + "Switch user" on the right. */
export function Header({ user, left }: { user: CurrentUser; left?: ReactNode }) {
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-white">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-4 px-4">
        <Link href="/" className="text-lg font-semibold text-ink">
          Docs Lite
        </Link>

        {left ? <div className="min-w-0 flex-1">{left}</div> : <div className="flex-1" />}

        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm leading-tight font-medium text-ink">{user.name}</p>
            <p className="text-xs leading-tight text-muted">{user.email}</p>
          </div>
          <span
            aria-hidden
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white"
          >
            {user.name.slice(0, 1).toUpperCase()}
          </span>
          <form action={logOut}>
            <button
              type="submit"
              className="cursor-pointer rounded-md border border-line px-3 py-1.5 text-sm font-medium text-muted transition hover:bg-canvas hover:text-ink"
            >
              Switch user
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
