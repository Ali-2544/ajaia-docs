"use client";

import { ChevronDown, FileText, LogOut } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { DropdownMenu, menuItemClass } from "@/components/dropdown-menu";
import { logOut } from "@/app/login/actions";
import type { CurrentUser } from "@/lib/auth";
import { avatarStyle, initial } from "@/lib/avatar";

/** App bar: logo and name on the left, user name + avatar menu on the right. */
export function Header({ user, center }: { user: CurrentUser; center?: ReactNode }) {
  const style = avatarStyle(user.name);

  return (
    <header className="sticky top-0 z-30 border-b border-line/80 bg-white/95 backdrop-blur print:hidden">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:gap-4">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-md transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
        >
          <span className="flex size-8 items-center justify-center rounded-md bg-accent text-white">
            <FileText className="size-4.5" aria-hidden />
          </span>
          <span className="text-lg font-semibold text-ink">Docs Lite</span>
        </Link>

        {center ? <div className="min-w-0 flex-1">{center}</div> : <div className="flex-1" />}

        <DropdownMenu
          width="w-60"
          trigger={({ open, toggle, ref }) => (
            <button
              ref={ref}
              type="button"
              onClick={toggle}
              aria-haspopup="menu"
              aria-expanded={open}
              className="flex cursor-pointer items-center gap-2 rounded-full py-1 pr-2 pl-1 transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
            >
              <span
                aria-hidden
                className={`flex size-8 items-center justify-center rounded-full text-sm font-semibold text-white ${style.avatar}`}
              >
                {initial(user.name)}
              </span>
              <span className="hidden text-sm font-medium text-ink sm:inline">{user.name}</span>
              <ChevronDown className="size-4 text-muted" aria-hidden />
              <span className="sr-only">Account menu for {user.name}</span>
            </button>
          )}
        >
          {() => (
            <>
              <div className="flex items-center gap-2.5 border-b border-line px-3.5 py-3">
                <span
                  aria-hidden
                  className={`flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white ${style.avatar}`}
                >
                  {initial(user.name)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink">{user.name}</span>
                  <span className="block truncate text-xs text-muted">{user.email}</span>
                </span>
              </div>

              <form action={logOut}>
                <button type="submit" role="menuitem" className={menuItemClass}>
                  <LogOut className="size-4 text-muted" aria-hidden />
                  Switch user
                </button>
              </form>
            </>
          )}
        </DropdownMenu>
      </div>
    </header>
  );
}
