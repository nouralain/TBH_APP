"use client";

import { ButtonLink } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

export default function Home() {
  const { t } = useI18n();
  const { ready, loggedIn } = useAuth();

  const features = [
    ["home.f1.title", "home.f1.body"],
    ["home.f2.title", "home.f2.body"],
    ["home.f3.title", "home.f3.body"],
  ] as const;

  return (
    <div className="flex flex-col gap-12 py-6 sm:py-12">
      <section className="flex flex-col items-start gap-5">
        <h1 className="max-w-xl text-4xl font-bold tracking-tight text-balance sm:text-5xl">{t("app.tagline")}</h1>
        <p className="max-w-lg text-lg text-muted">{t("app.description")}</p>
        <div className="flex flex-wrap gap-3">
          {ready && loggedIn ? (
            <ButtonLink href="/inbox">{t("home.cta.inbox")}</ButtonLink>
          ) : (
            <>
              <ButtonLink href="/register">{t("home.cta.start")}</ButtonLink>
              <ButtonLink href="/login" variant="secondary">
                {t("home.cta.login")}
              </ButtonLink>
            </>
          )}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {features.map(([title, body], index) => (
          <div key={title} className="rounded-2xl border border-border bg-surface p-5">
            <span className="mb-3 inline-flex size-8 items-center justify-center rounded-full bg-accent-soft text-sm font-semibold text-accent">
              {index + 1}
            </span>
            <h2 className="font-semibold">{t(title)}</h2>
            <p className="mt-1 text-sm text-muted">{t(body)}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
