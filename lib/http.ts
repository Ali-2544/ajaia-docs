/** Small helpers so every API route answers with the same error shape. */

export function jsonError(status: number, error: string, details?: unknown) {
  return Response.json(
    details === undefined ? { error } : { error, details },
    { status },
  );
}

export const unauthorized = () => jsonError(401, "Not logged in");
export const forbidden = () => jsonError(403, "You do not have access to this document");
export const notFound = () => jsonError(404, "Document not found");
export const badRequest = (details?: unknown) => jsonError(400, "Invalid request", details);
export const serverError = () => jsonError(500, "Something went wrong");

/** Parse a JSON request body without throwing on malformed input. */
export async function readJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}
