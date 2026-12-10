"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { useAppState } from "@/components/app/AppStateProvider";
import { STRINGS } from "@/lib/strings/en";

const NAVIGATION = [
  { href: "/", label: STRINGS.navigation.home, glyph: "⌂" },
  { href: "/chords/", label: STRINGS.navigation.chords, glyph: "C" },
  { href: "/scales/", label: STRINGS.navigation.scales, glyph: "S" },
  { href: "/trainer/", label: STRINGS.navigation.trainer, glyph: "?" },
  { href: "/circle/", label: STRINGS.navigation.circle, glyph: "○" },
  { href: "/settings/", label: STRINGS.navigation.settings, glyph: "⚙" },
] as const;

function normalizePathname(pathname: string): string {
  if (pathname === "/") {
    return "/";
  }
  return pathname.replace(/\/+$/u, "");
}

function isActive(pathname: string, href: string): boolean {
  const current = normalizePathname(pathname);
  const target = normalizePathname(href);
  return current === target;
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { hydrated } = useAppState();

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        {STRINGS.shell.skip}
      </a>
      <header className="app-topbar">
        <div className="topbar-inner">
          <Link
            className="wordmark"
            href="/"
            aria-label={`${STRINGS.product.name} ${STRINGS.navigation.home}`}
          >
            <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
              <path d="M8 8v32M16 5v38M24 4v40M32 5v38M40 8v32" />
              <path d="M6 15h36M6 24h36M6 33h36" />
              <circle cx="16" cy="15" r="3.8" />
              <circle cx="32" cy="33" r="3.8" />
            </svg>
            <span>{STRINGS.product.name}</span>
          </Link>

          <span className="local-badge">
            <span aria-hidden="true" />
            {STRINGS.shell.local}
          </span>

          <nav className="main-nav" aria-label={STRINGS.shell.primaryNavigation}>
            {NAVIGATION.map((item) => (
              <Link
                className="nav-link"
                data-active={isActive(pathname, item.href) || undefined}
                href={item.href}
                aria-current={isActive(pathname, item.href) ? "page" : undefined}
                key={item.href}
              >
                <span className="nav-glyph" aria-hidden="true">
                  {item.glyph}
                </span>
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <div
        id="main-content"
        className="app-content"
        aria-busy={!hydrated}
        inert={!hydrated ? true : undefined}
      >
        {children}
      </div>
    </div>
  );
}
