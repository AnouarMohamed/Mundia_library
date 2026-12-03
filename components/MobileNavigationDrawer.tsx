"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

type MobileNavigationDrawerProps = {
  id: string;
  title: string;
  triggerLabel: string;
  closeLabel: string;
  breakpoint: "md" | "lg";
  children: (closeAfterNavigation: () => void) => ReactNode;
  footer?: (closeAfterNavigation: () => void) => ReactNode;
};

export function MobileNavigationDrawer({
  id,
  title,
  triggerLabel,
  closeLabel,
  breakpoint,
  children,
  footer,
}: MobileNavigationDrawerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const hiddenAtDesktop = breakpoint === "md" ? "md:hidden" : "lg:hidden";

  useEffect(() => setIsHydrated(true), []);

  const close = (restoreFocus = true) => {
    setIsOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  };

  useEffect(() => {
    const media = window.matchMedia(
      breakpoint === "md" ? "(min-width: 768px)" : "(min-width: 1024px)",
    );
    const closeAtDesktop = () => {
      if (media.matches) setIsOpen(false);
    };
    closeAtDesktop();
    media.addEventListener("change", closeAtDesktop);
    return () => media.removeEventListener("change", closeAtDesktop);
  }, [breakpoint]);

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

  const closeAfterNavigation = () => close(false);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(true)}
        disabled={!isHydrated}
        className={cn(
          "flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-[var(--mundia-line)] bg-[var(--mundia-surface)] px-3 text-sm font-semibold text-[var(--mundia-navy)] transition-colors hover:bg-[var(--mundia-panel)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mundia-navy)] disabled:opacity-60",
          hiddenAtDesktop,
        )}
        aria-label={triggerLabel}
        aria-expanded={isOpen}
        aria-controls={id}
      >
        Menu
      </button>

      <dialog
        ref={dialogRef}
        id={id}
        aria-label={title}
        onCancel={(event) => {
          event.preventDefault();
          close();
        }}
        className={cn(
          "mobile-navigation-dialog fixed inset-0 z-50 m-0 h-dvh w-screen max-h-none max-w-none border-0 bg-transparent p-0",
          hiddenAtDesktop,
        )}
      >
        <button
          type="button"
          className="absolute inset-0 cursor-default"
          onClick={() => close()}
          aria-hidden="true"
          tabIndex={-1}
        />
        <div className="mobile-navigation-panel relative z-10 ml-auto flex h-full w-full flex-col overflow-hidden bg-[var(--mundia-surface)] shadow-2xl sm:w-[min(24rem,90vw)] sm:border-l sm:border-[var(--mundia-line)]">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--mundia-line)] px-6 pb-5 pt-[calc(1.5rem+env(safe-area-inset-top))]">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[var(--mundia-muted)]">
                Mundiapolis Library
              </p>
              <h2 className="mt-1 truncate font-serif text-[1.75rem] leading-tight text-[var(--mundia-ink)]">
                {title}
              </h2>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={() => close()}
              className="flex min-h-11 shrink-0 items-center justify-center rounded-lg px-2 text-sm font-semibold text-[var(--mundia-navy)] transition-colors hover:bg-[var(--mundia-panel)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mundia-navy)]"
              aria-label={closeLabel}
            >
              Close
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-6">
            {children(closeAfterNavigation)}
          </div>

          {footer && (
            <div className="shrink-0 border-t border-[var(--mundia-line)] px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-4">
              {footer(closeAfterNavigation)}
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}

export function MobileNavigationSection({
  label,
  children,
  dense = false,
}: {
  label: string;
  children: ReactNode;
  dense?: boolean;
}) {
  return (
    <section aria-label={label} className={cn(dense ? "mb-4 last:mb-0" : "mb-7 last:mb-0")}>
      <h3 className="mb-2 text-xs font-semibold text-[var(--mundia-muted)]">
        {label}
      </h3>
      <div>{children}</div>
    </section>
  );
}

export function MobileNavigationLink({
  href,
  label,
  description,
  onNavigate,
  exact = false,
  dense = false,
}: {
  href: string;
  label: string;
  description?: string;
  onNavigate?: () => void;
  exact?: boolean;
  dense?: boolean;
}) {
  const pathname = usePathname();
  const active =
    pathname === href || (!exact && pathname.startsWith(`${href}/`));

  return (
    <Link
      href={href}
      onNavigate={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex w-full flex-col justify-center border-b border-[var(--mundia-line)] text-sm font-medium text-[var(--mundia-ink)] transition-colors hover:text-[var(--mundia-navy)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mundia-navy)]",
        dense ? "min-h-11 py-2" : "min-h-14 py-3",
        active && "font-semibold text-[var(--mundia-navy)]",
      )}
    >
      <span>{label}</span>
      {description && <span className="mt-1 text-xs font-normal leading-5 text-[var(--mundia-muted)]">{description}</span>}
    </Link>
  );
}
