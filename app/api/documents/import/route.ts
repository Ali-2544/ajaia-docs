import { getCurrentUser } from "@/lib/auth";
import { docxToMarkdown } from "@/lib/docx";
import { jsonError, serverError, unauthorized } from "@/lib/http";
import type { ImportErrorCode } from "@/lib/import";
import { ImportError, assertImportable, fileExtension, importDocument } from "@/lib/import";
import { prisma } from "@/lib/prisma";

import type { Prisma } from "@/lib/generated/prisma/client";

/** Clear, specific status codes -- the UI shows `error` either way. */
const STATUS_BY_CODE: Record<ImportErrorCode, number> = {
  "unsupported-type": 415,
  "too-large": 413,
  empty: 400,
  "missing-file": 400,
  unreadable: 400,
};

function importFailure(error: ImportError) {
  return jsonError(STATUS_BY_CODE[error.code], error.message);
}

/**
 * Decode an upload to text. Word documents go through mammoth's markdown
 * writer, which emits exactly the subset lib/import.ts understands (headings,
 * bold, italic, lists), so .docx reuses the markdown converter.
 */
async function extractText(file: File): Promise<string> {
  if (fileExtension(file.name) !== ".docx") return file.text();

  try {
    return await docxToMarkdown(Buffer.from(await file.arrayBuffer()));
  } catch {
    throw new ImportError("unreadable", "That Word document could not be read.");
  }
}

/** POST /api/documents/import -> create a document from an uploaded file. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(400, "Expected a file upload");
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.name.length === 0) {
    return importFailure(new ImportError("missing-file", "No file was uploaded."));
  }

  try {
    // Check the name and size before decoding the bytes.
    assertImportable(file.name, file.size);

    const { title, content } = importDocument({
      filename: file.name,
      size: file.size,
      text: await extractText(file),
    });

    const document = await prisma.document.create({
      data: {
        title,
        content: content as Prisma.InputJsonValue,
        ownerId: user.id,
      },
      select: { id: true, title: true, createdAt: true, updatedAt: true },
    });

    return Response.json(document, { status: 201 });
  } catch (error) {
    if (error instanceof ImportError) return importFailure(error);

    console.error("POST /api/documents/import failed", error);
    return serverError();
  }
}
