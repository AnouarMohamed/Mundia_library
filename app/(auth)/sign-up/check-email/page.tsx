import Link from "next/link";

import { ResendStudentVerificationForm } from "@/components/StudentRegistrationForms";

export const metadata = {
  title: "Check your email | Mundiapolis Library",
  robots: { index: false, follow: false },
};

export default function CheckStudentEmailPage() {
  return (
    <section className="space-y-6">
      <div>
        <p className="text-sm font-medium text-[var(--mundia-navy)]">
          Step 1 of 3
        </p>
        <h1 className="mt-1 font-serif text-3xl text-[var(--mundia-ink)]">
          Check your inbox
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--mundia-muted)]">
          If this email can be used for a new account, a verification link will
          arrive shortly. Check your spam folder too. The link expires after 30
          minutes.
        </p>
        <p className="mt-3 text-sm leading-6 text-[var(--mundia-muted)]">
          Already registered? No signup email is sent for an existing account.
          Sign in with your library credentials, or contact the library if you
          need help accessing your account.
        </p>
      </div>
      <ResendStudentVerificationForm />
      <Link
        href="/sign-in"
        className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--mundia-navy)] hover:underline"
      >
        Sign in to an existing account
      </Link>
    </section>
  );
}
