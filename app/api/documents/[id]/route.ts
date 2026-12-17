import type { Prisma } from "@/lib/generated/prisma/client";

import { canAccess, canDelete } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import {
  badRequest,
  forbidden,
  notFound,
  readJsonBody,
  serverError,
  unauthorized,
} from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { formatIssues, updateDocumentSchema } from "@/lib/validation";

type RouteParams = { params: Promise<{ id: string }> };

/** Load the document plus everything `canAccess` needs to judge it. */
function loadDocument(id: string) {
  return prisma.document.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      shares: { select: { documentId: true, userId: true } },
    },
  });
}

/** GET /api/documents/[id] */
export async function GET(_request: Request, { params }: RouteParams) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;

  try {
    const document = await loadDocument(id);
    if (!document) return notFound();

    const role = canAccess(document, user.id, document.shares);
    if (!role) return forbidden();

    return Response.json({
      id: document.id,
      title: document.title,
      content: document.content,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
      owner: document.owner,
      role,
    });
  } catch (error) {
    console.error(`GET /api/documents/${id} failed`, error);
    return serverError();
  }
}

/** PATCH /api/documents/[id] -> update title and/or content. Owner or shared. */
export async function PATCH(request: Request, { params }: RouteParams) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;

  const parsed = updateDocumentSchema.safeParse(await readJsonBody(request));
  if (!parsed.success) return badRequest(formatIssues(parsed.error));

  try {
    const document = await loadDocument(id);
    if (!document) return notFound();

    const role = canAccess(document, user.id, document.shares);
    if (!role) return forbidden();

    const data: Prisma.DocumentUpdateInput = {};
    if (parsed.data.title !== undefined) data.title = parsed.data.title;
    if (parsed.data.content !== undefined) {
      data.content = parsed.data.content as Prisma.InputJsonValue;
    }

    const updated = await prisma.document.update({
      where: { id },
      data,
      select: { id: true, title: true, updatedAt: true },
    });

    return Response.json(updated);
  } catch (error) {
    console.error(`PATCH /api/documents/${id} failed`, error);
    return serverError();
  }
}

/** DELETE /api/documents/[id] -> owner only. */
export async function DELETE(_request: Request, { params }: RouteParams) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const { id } = await params;

  try {
    const document = await loadDocument(id);
    if (!document) return notFound();

    const role = canAccess(document, user.id, document.shares);
    if (!role) return forbidden();
    if (!canDelete(role)) return forbidden();

    await prisma.document.delete({ where: { id } });

    return new Response(null, { status: 204 });
  } catch (error) {
    console.error(`DELETE /api/documents/${id} failed`, error);
    return serverError();
  }
}
