import { canAccess } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { loadDocumentWithAccess } from "@/lib/documents";
import { jsonError, notFound, serverError, unauthorized } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { checkUnshare } from "@/lib/sharing";

type RouteParams = { params: Promise<{ id: string; userId: string }> };

/** DELETE /api/documents/[id]/shares/[userId] -> revoke access. Owner only. */
export async function DELETE(_request: Request, { params }: RouteParams) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id, userId } = await params;

  try {
    const document = await loadDocumentWithAccess(id);
    if (!document) return notFound();

    const role = canAccess(document, user.id, document.shares);

    const problem = checkUnshare({
      role,
      shareExists: document.shares.some((share) => share.userId === userId),
    });

    if (problem) return jsonError(problem.status, problem.error);

    await prisma.documentShare.delete({
      where: { documentId_userId: { documentId: id, userId } },
    });

    return new Response(null, { status: 204 });
  } catch (error) {
    console.error(`DELETE /api/documents/${id}/shares/${userId} failed`, error);
    return serverError();
  }
}
