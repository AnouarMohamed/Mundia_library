import { z } from "zod";

const toFormNumber = (value: unknown) =>
  value === "" || value === null || value === undefined
    ? undefined
    : typeof value === "symbol"
      ? Number.NaN
      : Number(value);

/** Student email addresses are normalized before any database lookup. */
export const studentRegistrationEmailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .max(254, "Email address is too long")
  .email("Please enter a valid email address")
  .transform((email) => email.toLowerCase());

/** Details are collected only after the student verifies their email. */
export const studentRegistrationDetailsSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(3, "Full name must be at least 3 characters")
    .max(255, "Full name must be less than 255 characters"),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters")
    .max(128, "Password must be at most 128 characters"),
  universityId: z.preprocess(
    toFormNumber,
    z
      .number({
        error: (issue) =>
          issue.input === undefined
            ? "University ID is required"
            : "University ID must be a number",
      })
      .int("University ID must be a whole number (no decimals)")
      .min(1, "University ID must be a positive number")
      .max(
        99999999,
        "University ID is too large. Maximum allowed 8-digit number",
      ),
  ),
});

/**
 * Validation schema for the student login (sign-in) form.
 */
export { signInSchema } from "./validations/sign-in";

/**
 * Validation schema for creating or updating a book record.
 *
 * This schema covers core bibliographic data and inventory tracking.
 */
export const bookSchema = z.object({
  /** Official title of the book. */
  title: z
    .string()
    .trim()
    .min(1, "Book title is required")
    .min(2, "Book title must be at least 2 characters")
    .max(100, "Book title must be less than 100 characters"),
  /** Long-form description or abstract. */
  description: z
    .string()
    .trim()
    .min(1, "Book description is required")
    .min(10, "Book description must be at least 10 characters")
    .max(1000, "Book description must be less than 1000 characters"),
  /** Primary author or authors. */
  author: z
    .string()
    .trim()
    .min(1, "Author name is required")
    .min(2, "Author name must be at least 2 characters")
    .max(100, "Author name must be less than 100 characters"),
  /** Category or genre (e.g., "Computer Science", "Fiction"). */
  genre: z
    .string()
    .trim()
    .min(1, "Genre is required")
    .min(2, "Genre must be at least 2 characters")
    .max(50, "Genre must be less than 50 characters"),
  /** Average star rating (1-5). */
  rating: z.preprocess(
    toFormNumber,
    z
      .number({
        error: (issue) =>
          issue.input === undefined
            ? "Rating is required"
            : "Rating must be a number",
      })
      .int("Rating must be a whole number")
      .min(1, "Rating must be at least 1 star")
      .max(5, "Rating cannot exceed 5 stars"),
  ),
  /** Total number of copies owned by the library. */
  totalCopies: z.preprocess(
    toFormNumber,
    z
      .number({
        error: (issue) =>
          issue.input === undefined
            ? "Total copies is required"
            : "Total copies must be a number",
      })
      .int("Total copies must be a whole number")
      .positive("Total copies must be a positive number")
      .lte(10000, "Total copies cannot exceed 10,000"),
  ),
  /** URL to the hosted cover image. */
  coverUrl: z
    .string()
    .min(1, "Book cover image is required. Please upload a cover image."),
  /** Hex code color used for UI theming based on the cover. */
  coverColor: z
    .string()
    .trim()
    .min(1, "Primary color is required")
    .regex(
      /^#[0-9A-F]{6}$/i,
      "Primary color must be a valid hex color (e.g., #FF5733)",
    ),
  /** URL to a video trailer or introduction. */
  videoUrl: z
    .string()
    .min(1, "Book trailer is required. Please upload a book trailer video."),
  /** One-line summary of the book. */
  summary: z
    .string()
    .trim()
    .min(1, "Book summary is required")
    .min(10, "Book summary must be at least 10 characters"),
  /** International Standard Book Number. */
  isbn: z
    .string()
    .trim()
    .max(20, "ISBN must be less than 20 characters")
    .optional(),
  /** Year of publication (1000 - Current Year). */
  publicationYear: z.coerce
    .number({
      error: "Publication year must be a number",
    })
    .int("Publication year must be a whole number")
    .min(1000, "Publication year must be at least 1000")
    .max(
      new Date().getFullYear(),
      `Publication year cannot exceed ${new Date().getFullYear()}`,
    )
    .optional(),
  /** Publishing house. */
  publisher: z
    .string()
    .trim()
    .max(255, "Publisher name must be less than 255 characters")
    .optional(),
  /** Language of the text. */
  language: z
    .string()
    .trim()
    .max(50, "Language must be less than 50 characters")
    .optional(),
  /** Total number of pages. */
  pageCount: z.coerce
    .number({
      error: "Page count must be a number",
    })
    .int("Page count must be a whole number")
    .positive("Page count must be a positive number")
    .optional(),
  /** Book edition. */
  edition: z
    .string()
    .trim()
    .max(50, "Edition must be less than 50 characters")
    .optional(),
  /** Flag to determine if the book is visible in the public catalog. */
  isActive: z.boolean().optional(),
});
