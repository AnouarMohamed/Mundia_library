/**
 * AuthForm Component
 *
 * A reusable credential sign-in form built with React Hook Form and Zod.
 * It renders the configured credential sign-in fields and leaves student
 * registration to the email-verification flow.
 *
 * Features:
 * - Type-safe form handling using Generics.
 * - Integrated validation via @hookform/resolvers/zod.
 * - Dynamic field rendering based on schema keys.
 * - Automatic toast notifications for success/error states.
 * - Tailwind-based styling for consistent UI.
 *
 * @template T - The shape of the form data, extending FieldValues.
 */

"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  DefaultValues,
  FieldValues,
  Path,
  SubmitHandler,
  useForm,
} from "react-hook-form";
import type { $ZodType } from "zod/v4/core";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { FIELD_NAMES, FIELD_TYPES, FIELD_PLACEHOLDERS } from "@/constants";
import { showToast } from "@/lib/toast";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Props for the AuthForm component.
 */
interface Props<T extends FieldValues, TOutput extends FieldValues> {
  /** The Zod validation schema for the form. */
  schema: $ZodType<TOutput, T>;
  /** Initial values for the form fields. */
  defaultValues: T;
  /**
   * Async submission handler.
   * @param data - The validated form data.
   * @returns A promise resolving to a success flag and optional error messages.
   */
  onSubmit: (
    data: TOutput,
  ) => Promise<
    { success: true } | { success: false; error?: string; fieldError?: string }
  >;
  /** Allows a composed sign-in page to provide a single shared heading. */
  showHeader?: boolean;
  /** Controls the legacy sign-in/sign-up cross-link. */
  showAlternateLink?: boolean;
  /** Optional submit copy for local compatibility authentication. */
  submitLabel?: string;
  /** Fixed local path to open after a successful action. */
  successRedirect?: string;
  /** Context-specific copy below the auth heading. */
  headerDescription?: string;
}

const AuthForm = <T extends FieldValues, TOutput extends FieldValues>({
  schema,
  defaultValues,
  onSubmit,
  showHeader = true,
  showAlternateLink = true,
  submitLabel,
  successRedirect,
  headerDescription,
}: Props<T, TOutput>) => {
  const router = useRouter();
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => setIsHydrated(true), []);

  /**
   * Initialize the form with Zod resolver.
   */
  const form = useForm<T, unknown, TOutput>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues as DefaultValues<T>,
  });

  /**
   * Centralized submit handler.
   * Handles server response, error mapping to form fields, and navigation.
   */
  const handleSubmit: SubmitHandler<TOutput> = async (data) => {
    const result = await onSubmit(data);

    if (result.success) {
      showToast.auth.signInSuccess();
      router.push(successRedirect ?? "/");
    } else {
      // Map server-side validation errors back to the form if applicable
      if (result.error && result.fieldError) {
        form.setError(result.error as Path<T>, {
          type: "server",
          message: result.fieldError,
        });
        showToast.error("Validation Error", result.fieldError);
      } else {
        showToast.error(
          "Authentication Error",
          result.error ?? "An unexpected error occurred.",
        );
      }
    }
  };

  const isSubmitting = form.formState.isSubmitting;

  return (
    <div className="space-y-6">
      {showHeader && (
        <div>
          <h1 className="text-2xl font-semibold text-[var(--mundia-ink)]">
            Sign in
          </h1>
          <p className="mt-1 text-sm text-[var(--mundia-muted)]">
            {headerDescription ?? "Access your library account"}
          </p>
        </div>
      )}

      {/* Main Form Section */}
      <Form {...form}>
        <form
          method="post"
          onSubmit={form.handleSubmit(handleSubmit)}
          className="space-y-4"
        >
          {/* Dynamic Field Mapping */}
          {Object.keys(defaultValues).map((field) => (
            <FormField
              key={field}
              control={form.control}
              name={field as Path<T>}
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-sm font-medium text-[var(--mundia-ink)]">
                    {FIELD_NAMES[field.name as keyof typeof FIELD_NAMES]}
                  </FormLabel>
                  <FormControl>
                    <Input
                      required
                      type={
                        FIELD_TYPES[field.name as keyof typeof FIELD_TYPES]
                      }
                      placeholder={
                        FIELD_PLACEHOLDERS[
                          field.name as keyof typeof FIELD_PLACEHOLDERS
                        ] || ""
                      }
                      {...field}
                      value={
                        field.value === undefined ||
                        field.value === null ||
                        field.value === 0
                          ? ""
                          : field.value
                      }
                      onChange={(e) => {
                        const value = e.target.value;
                        if (field.name === "universityId") {
                          field.onChange(
                            value === "" ? undefined : Number(value),
                          );
                        } else {
                          field.onChange(value);
                        }
                      }}
                      className="form-input"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}

          {/* Submit Button */}
          <Button
            type="submit"
            className="!mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[var(--mundia-navy)] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[var(--mundia-navy-strong)]"
            disabled={!isHydrated || isSubmitting}
          >
            {isSubmitting
              ? "Signing in..."
              : (submitLabel ?? "Sign In")}
            {!isSubmitting && <ArrowRight className="size-4" />}
          </Button>
        </form>
      </Form>

      {/* Footer / Redirection Section */}
      {showAlternateLink && (
        <p className="text-center text-sm text-[var(--mundia-muted)]">
          New student?{" "}
          <Link
            href="/sign-up"
            className="font-semibold text-[var(--mundia-navy)] hover:underline"
          >
            Request an account
          </Link>
        </p>
      )}
    </div>
  );
};
export default AuthForm;
