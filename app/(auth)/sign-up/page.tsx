import Link from "next/link";

import { StudentEmailRegistrationForm } from "@/components/StudentRegistrationForms";
import config from "@/lib/config";

export const metadata = {
  title: "Student registration | Mundiapolis Library",
  robots: { index: false, follow: false },
};

export default function StudentRegistrationPage() {
  if (!config.env.enableVerifiedStudentSignup) {
    return (
      <section className="space-y-5">
        <div>
          <h1 className="font-serif text-3xl text-[var(--mundia-ink)]">
            Student registration is closed
          </h1>
          <p className="mt-2 text-sm leading-6 text-[var(--mundia-muted)]">
            Contact the library if you need an account. Visitors can still browse
            the public catalog and open learning collection.
          </p>
        </div>
        <Link
          href="/sign-in"
          className="inline-flex min-h-11 items-center font-semibold text-[var(--mundia-navy)] hover:underline"
        >
          Return to sign in
        </Link>
      </section>
    );
  }

  return (
    <section className="space-y-5">
      <div>
        <p className="text-sm font-medium text-[var(--mundia-navy)]">
          For Mundiapolis students
        </p>
        <h1 className="mt-1 font-serif text-3xl text-[var(--mundia-ink)]">
          Create your library account
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--mundia-muted)]">
          Start with your university email. We’ll verify your mailbox before
          collecting account details. After that, library staff will review
          your request before you can sign in.
        </p>
      </div>
      <StudentEmailRegistrationForm />
    </section>
  );
}
