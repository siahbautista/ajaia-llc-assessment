import { z } from "zod";
import { MAX_TITLE_LENGTH, contentSchema } from "@/lib/domain/content";


const titleSchema = z
  .string()
  .trim()
  .min(1, "Title is required")
  .max(MAX_TITLE_LENGTH, `Title must be at most ${MAX_TITLE_LENGTH} characters`);

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());

export const loginBody = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const createDocumentBody = z.object({
  title: titleSchema.optional(),
});

export const updateDocumentBody = z
  .object({
    title: titleSchema.optional(),
    content: contentSchema.optional(),
  })
  .refine((body) => body.title !== undefined || body.content !== undefined, {
    message: "Provide a title or content",
  });

export const shareBody = z.object({
  email: emailSchema,
  role: z.enum(["editor", "viewer"]),
});

export const uuidParam = z.uuid();
