"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { cx } from "./ui";

export function Navbar() {
  const { t, lang, setLang } = useI18n();
  const { ready, loggedIn, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const link = (href: string, label: string) => (
    <Link
      href={href}
      className={cx(
        "rounded-lg px-3 py-1.5 text-sm transition-colors",
        pathname.startsWith(href) ? "bg-accent-soft font-medium text-accent" : "text-muted hover:text-fg",
      )}
    >
      {label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-10 border-b border-border bg-bg/85 backdrop-blur">
      <nav className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-2 gap-y-2 px-4 py-3">
        <Link href="/" className="me-auto text-lg font-bold tracking-tight text-accent">
          {t("app.name")}
        </Link>

        {ready && loggedIn && (
          <>
            {link("/inbox", t("nav.inbox"))}
            {link("/sent", t("nav.sent"))}
            {link("/settings", t("nav.settings"))}
          </>
        )}
        {ready && !loggedIn && (
          <>
            {link("/login", t("nav.login"))}
            {link("/register", t("nav.register"))}
          </>
        )}

        <button
          type="button"
          onClick={() => setLang(lang === "en" ? "ar" : "en")}
          className="rounded-lg px-3 py-1.5 text-sm text-muted hover:text-fg"
          lang={lang === "en" ? "ar" : "en"}
        >
          {t("nav.language")}
        </button>

        {ready && loggedIn && (
          <button
            type="button"
            onClick={async () => {
              await signOut();
              // protected pages redirect by themselves (RequireAuth); public pages go to /login
              if (pathname === "/" || pathname.startsWith("/u/")) router.push("/login");
            }}
            className="rounded-lg px-3 py-1.5 text-sm text-muted hover:text-fg"
          >
            {t("nav.logout")}
          </button>
        )}
      </nav>
    </header>
  );
}
