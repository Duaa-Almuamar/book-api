import { z } from "zod";

/** Builds a required, trimmed, non-empty string field with readable error messages. */
const textField = (name: string) =>
  z
    .string({
      error: (issue) =>
        issue.input === undefined ? `${name} is required` : `${name} must be a string`,
    })
    .trim()
    .min(1, `${name} cannot be empty`)
    .max(200, `${name} must be at most 200 characters`);

const availableField = z.boolean({ error: "available must be true or false" });

/** Shared object options: a clear message when the body is not a JSON object at all. */
const bodyOptions = {
  error: (issue: { code: string }) =>
    issue.code === "invalid_type" ? "Request body must be a JSON object" : undefined,
};

/** POST /books: title, author, genre are required; available defaults to true. Unknown keys are rejected. */
export const createBookSchema = z.strictObject(
  {
    title: textField("title"),
    author: textField("author"),
    genre: textField("genre"),
    available: availableField.default(true),
  },
  bodyOptions,
);

/** PATCH /books/:id: every field is optional, but at least one must be sent. */
export const updateBookSchema = z
  .strictObject(
    {
      title: textField("title").optional(),
      author: textField("author").optional(),
      genre: textField("genre").optional(),
      available: availableField.optional(),
    },
    bodyOptions,
  )
  .refine((body) => Object.keys(body).length > 0, {
    message: "Provide at least one field to update: title, author, genre, available",
  });

export type CreateBookInput = z.infer<typeof createBookSchema>;
export type UpdateBookInput = z.infer<typeof updateBookSchema>;
