import { ArrowRight, Building2 } from "lucide-react";
import Link from "next/link";
import ClearLogoutFlag from "@/components/ClearLogoutFlag";
import LocalCredentialSignIn from "@/components/LocalCredentialSignIn";
import { Button } from "@/components/ui/button";
import { signInWithInstitutionalOidc } from "@/lib/actions/auth";
import config from "@/lib/config";
import { safeGuestReturnPath } from "@/lib/guest/return-path";

/**
 * Institutional OIDC is the primary product sign-in. The password form is
 * rendered only when the server has admitted the local compatibility mode.
 */
const Page = async ({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}) => {
  const { error, callbackUrl } = await searchParams;
  const returnPath = safeGuestReturnPath(callbackUrl);
  const oidcEnabled = config.env.oidc.enabled;
  const localCredentialsEnabled = config.env.localCredentialsEnabled;

  return (
    <div className="space-y-6">
      <ClearLogoutFlag />

      <div>
        <h1 className="text-2xl font-semibold text-[var(--mundia-ink)]">
          Sign in
        </h1>
        <p className="mt-1 text-sm text-[var(--mundia-muted)]">
          Access your library account
        </p>
      </div>

      {error && (
        <p
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-950"
          role="alert"
        >
          Sign-in was not accepted. Confirm that your institutional account is
          active, then contact the library if the problem continues.
        </p>
      )}

      {oidcEnabled && (
        <form action={signInWithInstitutionalOidc}>
          <input type="hidden" name="callbackUrl" value={returnPath} />
          <Button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--mundia-navy)] px-6 py-6 text-base font-semibold text-white transition-colors hover:bg-[var(--mundia-navy-strong)]"
          >
            <Building2 aria-hidden="true" />
            Continue with your institutional account
            <ArrowRight aria-hidden="true" />
          </Button>
        </form>
      )}

      {oidcEnabled && localCredentialsEnabled && (
        <div className="flex items-center gap-3" aria-hidden="true">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-xs font-medium uppercase tracking-wide text-[var(--mundia-muted)]">
            Local testing only
          </span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>
      )}

      {localCredentialsEnabled && (
        <div className="space-y-3">
          {!oidcEnabled && (
            <output className="block w-full border-t border-[var(--mundia-line)] pt-4 text-sm leading-6 text-[var(--mundia-muted)]">
              Use your library-issued credentials.
            </output>
          )}
          <LocalCredentialSignIn
            institutionalOidcEnabled={oidcEnabled}
            successRedirect={returnPath}
          />
        </div>
      )}

      {!oidcEnabled && !localCredentialsEnabled && (
        <p
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-950"
          role="alert"
        >
          Sign-in is unavailable because no approved identity provider is
          configured. Contact the library administrator.
        </p>
      )}

      {config.env.enableVerifiedStudentSignup && localCredentialsEnabled && (
        <p className="text-center text-sm text-[var(--mundia-muted)]">
          New student?{" "}
          <Link
            href="/sign-up"
            className="font-semibold text-[var(--mundia-navy)] hover:underline"
          >
            Create a student account
          </Link>
        </p>
      )}

      {config.env.guestAccessEnabled && (
        <div className="border-t border-[var(--mundia-line)] pt-5">
          <Link href="/guest" prefetch={false} className="flex min-h-12 items-center justify-center gap-2 rounded-lg border border-[var(--mundia-navy)] px-4 py-3 text-sm font-semibold text-[var(--mundia-navy)] hover:bg-[var(--mundia-panel)]">
            Continue as guest <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <p className="mt-2 text-center text-xs leading-5 text-[var(--mundia-muted)]">Explore books and verified open resources. Borrowing, reservations, reviews, and saved titles require member sign-in. Library-hosted files need separate rights and safety approval before public delivery.</p>
        </div>
      )}
    </div>
  );
};

export default Page;
