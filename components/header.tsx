"use client";

import { ChevronDown, FileText, LogOut } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { logOut } from "@/app/login/actions";
import type { CurrentUser } from "@/lib/auth";

/** App bar: logo and name on the left, user avatar menu on the right. */
export function Header({ user, center }: { user: CurrentUser; center?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (menu.current && !menu.current.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white print:hidden">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 sm:gap-4">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
        >
          <span className="flex size-8 items-center justify-center rounded-md bg-accent text-white">
            <FileText className="size-4.5" aria-hidden />
          </span>
          <span className="text-lg font-semibold text-ink">Docs Lite</span>
        </Link>

        {center ? <div className="min-w-0 flex-1">{center}</div> : <div className="flex-1" />}

        <div ref={menu} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-haspopup="menu"
            aria-expanded={open}
            className="flex cursor-pointer items-center gap-1.5 rounded-full py-1 pr-1.5 pl-1 transition hover:bg-canvas focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
          >
            <span
              aria-hidden
              className="flex size-8 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white"
            >
              {user.name.slice(0, 1).toUpperCase()}
            </span>
            <ChevronDown className="size-4 text-muted" aria-hidden />
            <span className="sr-only">Account menu for {user.name}</span>
          </button>

          {open ? (
            <div
              role="menu"
              className="absolute right-0 z-40 mt-2 w-60 overflow-hidden rounded-lg border border-line bg-white shadow-lg"
            >
              <div className="border-b border-line px-4 py-3">
                <p className="truncate text-sm font-medium text-ink">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>

              <form action={logOut}>
                <button
                  type="submit"
                  role="menuitem"
                  className="flex w-full cursor-pointer items-center gap-2 px-4 py-2.5 text-left text-sm text-ink transition hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-none"
                >
                  <LogOut className="size-4 text-muted" aria-hidden />
                  Switch user
                </button>
              </form>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
