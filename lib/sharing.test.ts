import { describe, expect, it } from "vitest";

import { checkShare, checkUnshare, normalizeEmail } from "./sharing";

const base = {
  role: "owner" as const,
  ownerId: "user-alice",
  targetUserId: "user-bob",
  alreadyShared: false,
};

describe("checkShare", () => {
  it("allows an owner to share with another user", () => {
    expect(checkShare(base)).toBeNull();
  });

  it("refuses to share with yourself", () => {
    const problem = checkShare({ ...base, targetUserId: "user-alice" });
    expect(problem?.status).toBe(400);
    expect(problem?.error).toMatch(/yourself/i);
  });

  it("refuses a non-owner", () => {
    expect(checkShare({ ...base, role: "shared" })?.status).toBe(403);
    expect(checkShare({ ...base, role: null })?.status).toBe(403);
  });

  it("checks ownership before anything else", () => {
    // A shared user must not be able to probe which emails exist.
    const problem = checkShare({
      ...base,
      role: "shared",
      targetUserId: null,
      alreadyShared: true,
    });
    expect(problem?.status).toBe(403);
  });

  it("reports an unknown email as 404", () => {
    expect(checkShare({ ...base, targetUserId: null })?.status).toBe(404);
  });

  it("reports an existing share as 409", () => {
    expect(checkShare({ ...base, alreadyShared: true })?.status).toBe(409);
  });
});

describe("checkUnshare", () => {
  it("allows an owner to remove an existing share", () => {
    expect(checkUnshare({ role: "owner", shareExists: true })).toBeNull();
  });

  it("refuses a non-owner", () => {
    expect(checkUnshare({ role: "shared", shareExists: true })?.status).toBe(403);
    expect(checkUnshare({ role: null, shareExists: true })?.status).toBe(403);
  });

  it("404s when there is no such share", () => {
    expect(checkUnshare({ role: "owner", shareExists: false })?.status).toBe(404);
  });
});

describe("normalizeEmail", () => {
  it("trims and lower-cases", () => {
    expect(normalizeEmail("  Bob@Ajaia.TEST ")).toBe("bob@ajaia.test");
  });
});
