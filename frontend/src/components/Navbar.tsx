"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { ButtonLink, cx } from "./ui";

const iconButton =
  "inline-flex size-10 items-center justify-center rounded-full border border-fg/20 text-fg transition-colors hover:border-fg/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function Navbar() {
  const { t, lang, setLang } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { ready, loggedIn, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const link = (href: string, label: string) => {
    const active = pathname.startsWith(href);
    return (
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cx(
          "px-2.5 py-2 text-sm transition-colors",
          active ? "font-semibold text-fg underline decoration-accent decoration-2 underline-offset-8" : "text-muted hover:text-fg",
        )}
      >
        {label}
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-20 border-b border-border/70 bg-bg/90 backdrop-blur">
      <div aria-hidden className="airmail h-1.5" />
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-1 gap-y-2 px-4 py-3 sm:px-6">
        <Link href="/" className="me-auto font-display text-[1.7rem] leading-none font-semibold italic" dir="ltr">
          tbh<span className="text-accent">.</span>
          <span className="sr-only">{t("app.name")}</span>
        </Link>

        {ready && loggedIn && (
          <>
            {link("/inbox", t("nav.inbox"))}
            {link("/sent", t("nav.sent"))}
            {link("/settings", t("nav.settings"))}
          </>
        )}
        {ready && !loggedIn && link("/login", t("nav.login"))}

        <button
          type="button"
          onClick={() => setLang(lang === "en" ? "ar" : "en")}
          className="ms-1 inline-flex h-10 items-center rounded-full border border-fg/20 px-3.5 text-sm transition-colors hover:border-fg/45"
          lang={lang === "en" ? "ar" : "en"}
        >
          {t("nav.language")}
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className={iconButton}
          aria-label={theme === "dark" ? t("theme.toLight") : t("theme.toDark")}
          title={theme === "dark" ? t("theme.toLight") : t("theme.toDark")}
        >
          {theme === "dark" ? <SunIcon /> : <MoonIcon />}
        </button>

        {ready && !loggedIn && (
          <ButtonLink href="/register" className="ms-1">
            {t("nav.register")}
          </ButtonLink>
        )}

        {ready && loggedIn && (
          <button
            type="button"
            onClick={async () => {
              await signOut();
              // protected pages redirect by themselves (RequireAuth); public pages go to /login
              if (pathname === "/" || pathname.startsWith("/u/")) router.push("/login");
            }}
            className="px-2.5 py-2 text-sm text-muted hover:text-fg"
          >
            {t("nav.logout")}
          </button>
        )}
      </nav>
    </header>
  );
}

function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}
