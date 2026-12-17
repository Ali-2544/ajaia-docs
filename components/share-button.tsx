"use client";

import { useEffect, useRef, useState } from "react";

import { useToast } from "@/components/toast";
import type { PersonWithAccess } from "@/lib/documents";

/**
 * Seeded accounts, surfaced as a hint because auth is mocked -- there is no
 * directory to search and no invite email to send.
 */
const SEEDED_EMAILS = ["alice@ajaia.test", "bob@ajaia.test", "carol@ajaia.test"];

type Message = { kind: "success" | "error"; text: string };

export function ShareButton({
  documentId,
  initialPeople,
}: {
  documentId: string;
  initialPeople: PersonWithAccess[];
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState(initialPeople);
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);

  const emailInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;

    emailInput.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function close() {
    setOpen(false);
    setMessage(null);
    setEmail("");
  }

  async function share(event: React.FormEvent) {
    event.preventDefault();

    const trimmed = email.trim();
    if (trimmed.length === 0) {
      setMessage({ kind: "error", text: "Enter an email address" });
      return;
    }

    setPending(true);
    setMessage(null);

    try {
      const response = await fetch(`/api/documents/${documentId}/shares`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });

      const body = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(body?.error ?? "Could not share this document");
      }

      setPeople(body.people as PersonWithAccess[]);
      setEmail("");
      setMessage({ kind: "success", text: `Shared with ${trimmed}` });
      toast({ kind: "success", text: `Shared with ${trimmed}` });
    } catch (cause) {
      const text = cause instanceof Error ? cause.message : "Could not share this document";
      setMessage({ kind: "error", text });
      toast({ kind: "error", text });
    } finally {
      setPending(false);
    }
  }

  async function remove(person: PersonWithAccess) {
    setPending(true);
    setMessage(null);

    try {
      const response = await fetch(
        `/api/documents/${documentId}/shares/${person.userId}`,
        { method: "DELETE" },
      );

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "Could not remove access");
      }

      setPeople((current) => current.filter((entry) => entry.userId !== person.userId));
      setMessage({ kind: "success", text: `Removed ${person.name}` });
      toast({ kind: "success", text: `Removed ${person.name}'s access` });
    } catch (cause) {
      const text = cause instanceof Error ? cause.message : "Could not remove access";
      setMessage({ kind: "error", text });
      toast({ kind: "error", text });
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="shrink-0 cursor-pointer rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-white transition hover:bg-blue-700"
      >
        Share
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/30 p-4 pt-24"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-dialog-title"
            className="w-full max-w-md rounded-lg border border-line bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="share-dialog-title" className="text-lg font-semibold text-ink">
                Share document
              </h2>
              <button
                type="button"
                onClick={close}
                aria-label="Close"
                className="cursor-pointer rounded px-2 text-xl leading-none text-muted transition hover:bg-canvas hover:text-ink"
              >
                ×
              </button>
            </div>

            <form onSubmit={share} className="mt-4 flex gap-2">
              <input
                ref={emailInput}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="Email address"
                className="min-w-0 flex-1 rounded-md border border-line px-3 py-2 text-sm text-ink focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={pending}
                className="shrink-0 cursor-pointer rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pending ? "…" : "Share"}
              </button>
            </form>

            <p className="mt-2 text-xs text-muted">
              Test accounts: {SEEDED_EMAILS.join(", ")}
            </p>

            {message ? (
              <p
                role="status"
                className={[
                  "mt-3 rounded-md px-3 py-2 text-sm",
                  message.kind === "success"
                    ? "bg-green-50 text-green-700"
                    : "bg-red-50 text-red-700",
                ].join(" ")}
              >
                {message.text}
              </p>
            ) : null}

            <h3 className="mt-6 text-xs font-semibold tracking-wide text-muted uppercase">
              People with access
            </h3>

            <ul className="mt-2 divide-y divide-line rounded-md border border-line">
              {people.map((person) => (
                <li key={person.userId} className="flex items-center gap-3 px-3 py-2.5">
                  <span
                    aria-hidden
                    className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-semibold text-white"
                  >
                    {person.name.slice(0, 1).toUpperCase()}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">
                      {person.name}
                    </span>
                    <span className="block truncate text-xs text-muted">{person.email}</span>
                  </span>

                  {person.role === "owner" ? (
                    <span className="shrink-0 text-xs font-medium text-muted">Owner</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => remove(person)}
                      disabled={pending}
                      className="shrink-0 cursor-pointer rounded-md border border-line px-2.5 py-1 text-xs font-medium text-muted transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </>
  );
}
