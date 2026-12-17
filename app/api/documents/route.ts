import { getCurrentUser } from "@/lib/auth";
import { DEFAULT_TITLE, EMPTY_DOC } from "@/lib/documents";
import { badRequest, readJsonBody, serverError, unauthorized } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { createDocumentSchema, formatIssues } from "@/lib/validation";

const listFields = {
  id: true,
  title: true,
  createdAt: true,
  updatedAt: true,
} as const;

/** GET /api/documents -> documents the user owns and documents shared with them. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  try {
    const [owned, shares] = await Promise.all([
      prisma.document.findMany({
        where: { ownerId: user.id },
        orderBy: { updatedAt: "desc" },
        select: listFields,
      }),
      prisma.documentShare.findMany({
        where: { userId: user.id },
        orderBy: { document: { updatedAt: "desc" } },
        select: {
          document: {
            select: {
              ...listFields,
              owner: { select: { id: true, name: true, email: true } },
            },
          },
        },
      }),
    ]);

    return Response.json({ owned, shared: shares.map((share) => share.document) });
  } catch (error) {
    console.error("GET /api/documents failed", error);
    return serverError();
  }
}

/** POST /api/documents -> create an empty document owned by the current user. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const body = (await readJsonBody(request)) ?? {};
  const parsed = createDocumentSchema.safeParse(body);
  if (!parsed.success) return badRequest(formatIssues(parsed.error));

  try {
    const document = await prisma.document.create({
      data: {
        title: parsed.data.title ?? DEFAULT_TITLE,
        content: EMPTY_DOC,
        ownerId: user.id,
      },
      select: listFields,
    });

    return Response.json(document, { status: 201 });
  } catch (error) {
    console.error("POST /api/documents failed", error);
    return serverError();
  }
}
