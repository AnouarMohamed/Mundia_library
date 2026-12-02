"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";

const links = [
  { href: "/guest", label: "Explore the library" },
  { href: "/courses", label: "Course reading lists" },
  { href: "/features", label: "Features" },
  { href: "/about", label: "About" },
];

export default function PublicMobileNavigation({
  guestAccessEnabled,
}: {
  guestAccessEnabled: boolean;
}) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    setIsOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!isOpen) {
      if (dialog.open) dialog.close();
      return;
    }
    if (!dialog.open) dialog.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)");
    const onResize = () => {
      if (desktop.matches) setIsOpen(false);
    };
    desktop.addEventListener("change", onResize);
    return () => desktop.removeEventListener("change", onResize);
  }, []);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-[var(--mundia-line)] text-[var(--mundia-navy)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mundia-navy)] md:hidden"
        aria-label="Open site menu"
        aria-expanded={isOpen}
        aria-controls="public-mobile-navigation"
      >
        <Menu className="size-5" aria-hidden="true" />
      </button>
      <dialog
        ref={dialogRef}
        id="public-mobile-navigation"
        aria-labelledby="public-mobile-navigation-title"
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        className="public-mobile-navigation-dialog fixed inset-0 z-50 m-0 h-dvh w-screen max-w-none border-0 bg-transparent p-0 md:hidden"
      >
        <button
          type="button"
          className="fixed inset-0 cursor-default"
          onClick={close}
          aria-hidden="true"
          tabIndex={-1}
        />
        <div className="relative z-10 ml-auto flex h-full w-[min(88vw,22rem)] flex-col overflow-y-auto border-l border-[var(--mundia-line)] bg-[var(--mundia-surface)] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
          <div className="flex min-h-16 items-center justify-between border-b border-[var(--mundia-line)] px-4">
            <h2 id="public-mobile-navigation-title" className="font-serif text-xl">
              Library menu
            </h2>
            <button
              ref={closeRef}
              type="button"
              onClick={close}
              className="flex size-11 items-center justify-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mundia-navy)]"
              aria-label="Close site menu"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <nav aria-label="Visitor navigation" className="flex-1 px-3 py-4">
            {links
              .filter((link) => guestAccessEnabled || link.href !== "/guest" && link.href !== "/courses")
              .map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={close}
                  aria-current={pathname === link.href ? "page" : undefined}
                  className="flex min-h-12 items-center rounded-lg px-3 text-sm font-medium text-[var(--mundia-ink)] hover:bg-[var(--mundia-panel)] aria-[current=page]:bg-[var(--mundia-panel)] aria-[current=page]:text-[var(--mundia-navy)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mundia-navy)]"
                >
                  {link.label}
                </Link>
              ))}
          </nav>
          <div className="border-t border-[var(--mundia-line)] p-4">
            <Link
              href="/sign-in"
              onClick={close}
              className="flex min-h-12 items-center justify-center rounded-lg bg-[var(--mundia-navy)] px-4 text-sm font-semibold text-[var(--mundia-paper)]"
            >
              Member sign in
            </Link>
          </div>
        </div>
      </dialog>
    </>
  );
}
