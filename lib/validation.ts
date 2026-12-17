import { z } from "zod";

/** Titles are trimmed first, then required to be 1-200 characters. */
export const titleSchema = z.string().trim().min(1, "Title is required").max(200, "Title must be 200 characters or fewer");

/** A TipTap document node. The inner content is opaque to us. */
export const contentSchema = z.looseObject({
  type: z.literal("doc"),
});

export const updateDocumentSchema = z
  .object({
    title: titleSchema.optional(),
    content: contentSchema.optional(),
  })
  .refine(
    (value) => value.title !== undefined || value.content !== undefined,
    { message: "Provide a title and/or content to update" },
  );

export const shareDocumentSchema = z.object({
  // Trim first: a pasted address often carries surrounding whitespace.
  email: z.string().trim().pipe(z.email("Enter a valid email address")),
});

export const createDocumentSchema = z.object({
  title: titleSchema.optional(),
});

/** Flatten a ZodError into a plain field -> messages map for the error body. */
export function formatIssues(error: z.ZodError) {
  return z.flattenError(error).fieldErrors;
}
