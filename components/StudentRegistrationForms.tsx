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
const signupEmailStorageKey = "mundia-student-signup-email";

export function StudentEmailRegistrationForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      try {
        const normalizedEmail = email.trim().toLowerCase();
        const result = await requestStudentVerification(normalizedEmail);
        if (result.success) {
          try {
            window.sessionStorage.setItem(signupEmailStorageKey, normalizedEmail);
          } catch {
            // Registration still works when browser storage is unavailable.
          }
          router.push("/sign-up/check-email");
          return;
        }
        setError(result.error ?? "Registration could not be started.");
      } catch {
        setError("We could not start registration. Please try again.");
      }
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

  useEffect(() => {
    try {
      setEmail(window.sessionStorage.getItem(signupEmailStorageKey) ?? "");
    } catch {
      // A direct visit can still enter an address manually.
    }
  }, []);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    startTransition(async () => {
      try {
        const normalizedEmail = email.trim().toLowerCase();
        const result = await requestStudentVerification(normalizedEmail);
        if (!result.success) {
          setError(result.error ?? "Please check the email address and try again.");
          return;
        }
        try {
          window.sessionStorage.setItem(signupEmailStorageKey, normalizedEmail);
        } catch {
          // The resend result does not depend on browser storage.
        }
        setMessage(
          "If this address can be used for a new account, another link will arrive shortly.",
        );
      } catch {
        setError("We could not request another link. Please try again.");
      }
    });
  };

  return (
    <details className="border-t border-[var(--mundia-line)] pt-5">
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-[var(--mundia-navy)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mundia-navy)]">
        Didn’t receive the email?
      </summary>
      <div className="space-y-4 pb-1 pt-3">
        <p className="text-sm leading-6 text-[var(--mundia-muted)]">
          Allow a minute for delivery, then check your spam folder. You can
          request another link below. If you already have an account, sign in.
        </p>
        <form onSubmit={submit} className="space-y-3">
          <label
            htmlFor="resend-student-email"
            className="text-sm font-medium text-[var(--mundia-ink)]"
          >
            Mundiapolis student email
          </label>
          <Input
            id="resend-student-email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className={inputClassName}
            placeholder="name@mundiapolis.ma"
          />
          <Button
            type="submit"
            variant="outline"
            className="min-h-11 w-full"
            disabled={isPending}
          >
            {isPending ? "Requesting link…" : "Request another link"}
          </Button>
        </form>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {message && (
          <output className="block text-sm text-[var(--mundia-success-strong)]">
            {message}
          </output>
        )}
      </div>
    </details>
  );
}

export function VerifyStudentEmailForm() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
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
    if (!token) return;
    startTransition(async () => {
      try {
        const result = await verifyStudentEmail(token);
        if (result.success) {
          try {
            window.sessionStorage.removeItem(signupEmailStorageKey);
          } catch {
            // Verification does not depend on browser storage.
          }
          router.replace("/sign-up/complete");
          return;
        }
        setError("This link is invalid or expired. Request a new verification email.");
        setToken("");
      } catch {
        setError("We could not verify the link. Please try again.");
      }
    });
  };

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {token === null && (
        <p className="text-sm text-[var(--mundia-muted)]">Checking your link…</p>
      )}
      {token === "" && (
        <p className="text-sm text-[var(--mundia-muted)]">
          Open the verification link from your Mundiapolis inbox to continue.
        </p>
      )}
      {token && (
        <Button
          type="button"
          className="min-h-12 w-full bg-[var(--mundia-navy)] text-base font-semibold text-[var(--mundia-paper)] hover:bg-[var(--mundia-navy-strong)]"
          disabled={isPending}
          onClick={verify}
        >
          {isPending ? "Verifying email…" : "Verify email and continue"}
        </Button>
      )}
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
    startTransition(async () => {
      try {
        const result = await finishStudentRegistration(details);
        if (result.success) {
          router.replace("/sign-up/pending-review");
          return;
        }
        setError(result.error ?? "Check your details and try again.");
      } catch {
        setError("We could not submit your account request. Please try again.");
      }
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
