import { VerifyStudentEmailForm } from "@/components/StudentRegistrationForms";

export const metadata = {
  title: "Verify your student email | Mundiapolis Library",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function VerifyStudentEmailPage() {
  return (
    <section className="space-y-5">
      <div>
        <p className="text-sm font-medium text-[var(--mundia-navy)]">
          Step 2 of 3
        </p>
        <h1 className="mt-1 font-serif text-3xl text-[var(--mundia-ink)]">
          Verify your student email
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--mundia-muted)]">
          Confirm the email link to continue. This confirms access to the mailbox;
          a library administrator still approves every account.
        </p>
      </div>
      <VerifyStudentEmailForm />
    </section>
  );
}
