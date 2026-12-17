"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import { createPortal } from "react-dom";

type TriggerArgs = {
  open: boolean;
  toggle: () => void;
  ref: Ref<HTMLButtonElement>;
};

/**
 * A dropdown rendered into a portal on document.body, so it is never clipped by
 * an ancestor's `overflow-hidden` and always paints above the page. Closes on
 * outside click and Escape, and follows its trigger on scroll and resize.
 */
export function DropdownMenu({
  trigger,
  children,
  align = "right",
  width = "w-52",
}: {
  trigger: (args: TriggerArgs) => ReactNode;
  children: (args: { close: () => void }) => ReactNode;
  align?: "left" | "right";
  width?: string;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open) return;

    function place() {
      const element = triggerRef.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      setPosition({
        top: rect.bottom + 6,
        left: align === "right" ? rect.right : rect.left,
      });
    }

    place();
    window.addEventListener("resize", place);
    // Capture phase so nested scroll containers are covered too.
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, align]);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      setOpen(false);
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
    <>
      {trigger({ open, toggle: () => setOpen((value) => !value), ref: triggerRef })}

      {open
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              style={{
                top: position.top,
                left: position.left,
                transform: align === "right" ? "translateX(-100%)" : undefined,
              }}
              className={`fixed z-[200] ${width} overflow-hidden rounded-xl border border-line bg-white py-1 shadow-xl ring-1 ring-black/5 print:hidden`}
            >
              {children({ close: () => setOpen(false) })}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/** Shared styling for items inside a DropdownMenu. */
export const menuItemClass =
  "flex w-full cursor-pointer items-center gap-2.5 px-3.5 py-2 text-left text-sm text-ink transition-colors hover:bg-canvas focus-visible:bg-canvas focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50";
