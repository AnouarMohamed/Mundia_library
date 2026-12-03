/**
 * Admin Header Component
 *
 * The specific navigational header for the administrator dashboard.
 * Displays the workspace identity and mobile navigation trigger.
 *
 * @author Mundia Library Team
 * @version 1.0.0
 */

import { Session } from "next-auth";
import MobileNavigation from "@/components/admin/MobileNavigation";

/**
 * Props for Admin Header
 */
interface AdminHeaderProps {
  /**
   * The current authenticated session object from NextAuth
   */
  session: Session;
}

/**
 * Admin Header
 *
 * Provides a consistent staff identity across administrative pages.
 *
 * @param {AdminHeaderProps} props - Component properties
 * @returns {JSX.Element} The rendered admin header
 */
const Header = ({ session }: AdminHeaderProps) => {
  return (
    <header className="admin-header">
      {/* Title and User Context */}
      <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--mundia-muted)]">
            Mundiapolis Library
          </p>
          <p className="font-serif text-xl text-[var(--mundia-ink)] sm:text-2xl">
            Staff workspace
          </p>
        </div>

        <MobileNavigation session={session} />
      </div>

    </header>
  );
};

export default Header;
