"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  finishStudentRegistration,
  requestStudentVerification,
  verifyStudentEmail,
} from "@/lib/actions/student-registration";

const inputClassName = "form-input min-h-11";

export function StudentEmailRegistrationForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    startTransition(() => {
      void (async () => {
        const result = await requestStudentVerification(email);
        if (result.success) {
          router.push("/sign-up/check-email");
          return;
        }
        setError(result.error ?? "Registration could not be started.");
      })();
    });
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <label
            htmlFor="student-email"
            className="text-sm font-medium text-[var(--mundia-ink)]"
          >
            Mundiapolis student email
          </label>
          <Input
            id="student-email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            maxLength={254}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "student-email-error" : undefined}
            className={inputClassName}
            placeholder="name@mundiapolis.ma"
          />
          {error && (
            <p id="student-email-error" role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
        </div>
        <Button
          type="submit"
          className="min-h-12 w-full bg-[var(--mundia-navy)] text-base font-semibold text-[var(--mundia-paper)] hover:bg-[var(--mundia-navy-strong)]"
          disabled={isPending}
        >
          {isPending ? "Sending verification link…" : "Send verification link"}
        </Button>
      </form>
      <p className="text-sm leading-6 text-[var(--mundia-muted)]">
        Email verification confirms access to that mailbox. Your library account
        will stay pending until a library administrator reviews it.
      </p>
      <p className="text-center text-sm text-[var(--mundia-muted)]">
        Already registered?{" "}
        <Link
          href="/sign-in"
          className="font-semibold text-[var(--mundia-navy)] hover:underline"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}

export function ResendStudentVerificationForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    startTransition(() => {
      void (async () => {
        const result = await requestStudentVerification(email);
        if (!result.success) {
          setError(result.error ?? "Please check the email address and try again.");
          return;
        }
        setMessage(
          "If this email can be used for a new account, a verification link will arrive shortly. Existing accounts can sign in instead.",
        );
      })();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <label
        htmlFor="resend-student-email"
        className="text-sm font-medium text-[var(--mundia-ink)]"
      >
        Resend a verification link
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          id="resend-student-email"
          type="email"
          autoComplete="email"
          maxLength={254}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className={inputClassName}
        />
        <Button
          type="submit"
          variant="outline"
          className="min-h-11 shrink-0"
          disabled={isPending}
        >
          {isPending ? "Sending…" : "Resend link"}
        </Button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {message && (
        <output className="block text-sm text-[var(--mundia-success-strong)]">
          {message}
        </output>
      )}
    </form>
  );
}

export function VerifyStudentEmailForm() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    const currentToken = window.location.hash.slice(1);
    setToken(currentToken);
    if (currentToken) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    }
  }, []);

  const verify = () => {
    setError(null);
    startTransition(() => {
      void (async () => {
        const result = await verifyStudentEmail(token);
        if (result.success) {
          router.replace("/sign-up/complete");
          return;
        }
        setError("This link is invalid or expired. Request a new verification email.");
      })();
    });
  };

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {!token && (
        <p className="text-sm text-[var(--mundia-muted)]">
          Open the verification link from your Mundiapolis inbox to continue.
        </p>
      )}
      <Button
        type="button"
        className="min-h-12 w-full bg-[var(--mundia-navy)] text-base font-semibold text-[var(--mundia-paper)] hover:bg-[var(--mundia-navy-strong)]"
        disabled={!token || isPending}
        onClick={verify}
      >
        {isPending ? "Verifying email…" : "Verify email and continue"}
      </Button>
      <Link
        href="/sign-up/check-email"
        className="block text-center text-sm font-semibold text-[var(--mundia-navy)] hover:underline"
      >
        Request another link
      </Link>
    </div>
  );
}

export function CompleteStudentRegistrationForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const formData = new FormData(event.currentTarget);
    const details = {
      fullName: formData.get("fullName"),
      universityId: formData.get("universityId"),
      password: formData.get("password"),
    };
    startTransition(() => {
      void (async () => {
        const result = await finishStudentRegistration(details);
        if (result.success) {
          router.replace("/sign-up/pending-review");
          return;
        }
        setError(result.error ?? "Check your details and try again.");
      })();
    });
  };

  return (
    <div className="space-y-5">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <label htmlFor="student-full-name" className="text-sm font-medium text-[var(--mundia-ink)]">
            Full name
          </label>
          <Input
            id="student-full-name"
            name="fullName"
            autoComplete="name"
            maxLength={255}
            required
            className={inputClassName}
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="student-university-id" className="text-sm font-medium text-[var(--mundia-ink)]">
            University ID
          </label>
          <Input
            id="student-university-id"
            name="universityId"
            type="number"
            inputMode="numeric"
            min={1}
            max={99999999}
            step={1}
            required
            className={inputClassName}
          />
        </div>
        <div className="space-y-2">
          <label htmlFor="student-password" className="text-sm font-medium text-[var(--mundia-ink)]">
            Password
          </label>
          <Input
            id="student-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
            className={inputClassName}
          />
          <p className="text-xs text-[var(--mundia-muted)]">Use at least 12 characters.</p>
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <Button
          type="submit"
          className="min-h-12 w-full bg-[var(--mundia-navy)] text-base font-semibold text-[var(--mundia-paper)] hover:bg-[var(--mundia-navy-strong)]"
          disabled={isPending}
        >
          {isPending ? "Submitting account request…" : "Submit for approval"}
        </Button>
      </form>
      <p className="text-sm leading-6 text-[var(--mundia-muted)]">
        No student card upload is required. A library administrator will review
        your verified email, name, and University ID before enabling member access.
      </p>
    </div>
  );
}
