"use client";

import AuthForm from "@/components/AuthForm";
import { signInWithCredentials } from "@/lib/actions/auth";
import { signInSchema } from "@/lib/validations/sign-in";

/**
 * Keep non-serializable Zod schema state inside the client boundary.
 */
const LocalCredentialSignIn = ({
  institutionalOidcEnabled,
  successRedirect,
}: {
  institutionalOidcEnabled: boolean;
  successRedirect?: string;
}) => (
  <AuthForm
    type="SIGN_IN"
    schema={signInSchema}
    defaultValues={{
      email: "",
      password: "",
    }}
    onSubmit={signInWithCredentials}
    showHeader={false}
    showAlternateLink={false}
    submitLabel={institutionalOidcEnabled ? "Local sign in" : "Sign In"}
    successRedirect={successRedirect}
  />
);

export default LocalCredentialSignIn;
