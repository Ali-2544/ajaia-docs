import { canAccess } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { loadDocumentWithAccess, peopleWithAccess } from "@/lib/documents";
import { badRequest, jsonError, notFound, readJsonBody, serverError, unauthorized } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { checkShare, normalizeEmail } from "@/lib/sharing";
import { formatIssues, shareDocumentSchema } from "@/lib/validation";

type RouteParams = { params: Promise<{ id: string }> };

/** POST /api/documents/[id]/shares -> share with an existing user by email. */
export async function POST(request: Request, { params }: RouteParams) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;

  const parsed = shareDocumentSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return badRequest(formatIssues(parsed.error));

  const email = normalizeEmail(parsed.data.email);

  try {
    const document = await loadDocumentWithAccess(id);
    if (!document) return notFound();

    const role = canAccess(document, user.id, document.shares);

    // Look the target up only after we know who is asking; `checkShare`
    // refuses a non-owner before it ever considers the email.
    const target = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    const problem = checkShare({
      role,
      ownerId: document.ownerId,
      targetUserId: target?.id ?? null,
      alreadyShared: document.shares.some((share) => share.userId === target?.id),
    });

    if (problem) return jsonError(problem.status, problem.error);

    await prisma.documentShare.create({
      data: { documentId: document.id, userId: target!.id },
    });

    const updated = await loadDocumentWithAccess(id);

    return Response.json(
      { people: updated ? peopleWithAccess(updated) : [] },
      { status: 201 },
    );
  } catch (error) {
    // Unique(documentId, userId) lost a race with a concurrent share.
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return jsonError(409, "That person already has access");
    }

    console.error(`POST /api/documents/${id}/shares failed`, error);
    return serverError();
  }
}
