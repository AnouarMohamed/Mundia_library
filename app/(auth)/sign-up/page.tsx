"use client";

import AuthForm from "@/components/AuthForm";
import { signUpSchema } from "@/lib/validations";
import { signUp } from "@/lib/actions/auth";

/**
 * Sign-up page using the shared AuthForm.
 */
const Page = () => (
  <AuthForm
    type="SIGN_UP"
    schema={signUpSchema}
    defaultValues={{
      email: "",
      password: "",
      fullName: "",
      // @ts-expect-error - undefined is used to show placeholder, but type expects number.
      // The form component handles this and the schema validates it correctly.
      universityId: undefined,
      universityCard: "",
    }}
    onSubmit={signUp}
  />
);

export default Page;
