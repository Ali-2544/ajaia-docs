import { describe, expect, it } from "vitest";

import { canAccess, canDelete } from "./access";

const doc = { id: "doc-1", ownerId: "user-alice" };

const shares = [
  { documentId: "doc-1", userId: "user-bob" },
  { documentId: "doc-2", userId: "user-carol" },
];

describe("canAccess", () => {
  it("gives the owner the 'owner' role", () => {
    expect(canAccess(doc, "user-alice", shares)).toBe("owner");
  });

  it("gives a shared user the 'shared' role", () => {
    expect(canAccess(doc, "user-bob", shares)).toBe("shared");
  });

  it("gives a stranger no access", () => {
    expect(canAccess(doc, "user-carol", shares)).toBeNull();
  });

  it("ignores shares belonging to other documents", () => {
    expect(canAccess({ id: "doc-2", ownerId: "user-alice" }, "user-bob", shares)).toBeNull();
  });

  it("returns null without a document or a user", () => {
    expect(canAccess(null, "user-alice", shares)).toBeNull();
    expect(canAccess(doc, null, shares)).toBeNull();
    expect(canAccess(doc, undefined, [])).toBeNull();
  });

  it("defaults to no shares", () => {
    expect(canAccess(doc, "user-bob")).toBeNull();
  });
});

describe("canDelete", () => {
  it("allows owners only", () => {
    expect(canDelete("owner")).toBe(true);
    expect(canDelete("shared")).toBe(false);
    expect(canDelete(null)).toBe(false);
  });
});
