import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { CompleteStudentRegistrationForm } from "@/components/StudentRegistrationForms";
import { hasActiveVerifiedSignupSession } from "@/lib/services/student-registration";

export const metadata = {
  title: "Complete registration | Mundiapolis Library",
  robots: { index: false, follow: false },
};

export default async function CompleteStudentRegistrationPage() {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("student_signup_session")?.value;
  if (!sessionToken || !(await hasActiveVerifiedSignupSession(sessionToken))) {
    redirect("/sign-up/check-email");
  }

  return (
    <section className="space-y-5">
      <div>
        <p className="text-sm font-medium text-[var(--mundia-navy)]">
          Step 3 of 3
        </p>
        <h1 className="mt-1 font-serif text-3xl text-[var(--mundia-ink)]">
          Finish your account request
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--mundia-muted)]">
          Your Mundiapolis email is verified. Add your details to enter the
          library’s approval queue.
        </p>
      </div>
      <CompleteStudentRegistrationForm />
    </section>
  );
}
