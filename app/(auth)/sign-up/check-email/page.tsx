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
          If the address can register, a verification link will arrive shortly.
          It expires after 30 minutes. Once verified, you can finish your
          application for staff approval.
        </p>
      </div>
      <ResendStudentVerificationForm />
      <Link
        href="/sign-in"
        className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--mundia-navy)] hover:underline"
      >
        Return to sign in
      </Link>
    </section>
  );
}
