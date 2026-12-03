"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { Centered, Spinner } from "./ui";

/** Sends logged-out visitors (or a session that just ended) to /login?next=<this page>. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { ready, loggedIn, exitTo } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // exitTo = the user logged out on purpose; otherwise the session expired -> come back here after login
    if (ready && !loggedIn) router.replace(exitTo ?? `/login?next=${encodeURIComponent(pathname)}`);
  }, [ready, loggedIn, exitTo, pathname, router]);

  if (!ready || !loggedIn) {
    return (
      <Centered>
        <Spinner className="me-2" /> {t("common.loading")}
      </Centered>
    );
  }
  return <>{children}</>;
}

/** Only allow same-site relative paths after login (no open redirect). */
export const safeNext = (next: string | null) => (next && next.startsWith("/") && !next.startsWith("//") ? next : "/inbox");
