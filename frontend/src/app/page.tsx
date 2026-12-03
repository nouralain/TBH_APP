"use client";

import Link from "next/link";
import { Postmark, Stamp } from "@/components/Paper";
import { ButtonLink, cx } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

const container = "mx-auto w-full max-w-6xl px-4 sm:px-6";

export default function Home() {
  const { t } = useI18n();
  const { ready, loggedIn } = useAuth();

  const steps = [
    ["home.f1.tag", "home.f1.title", "home.f1.body"],
    ["home.f2.tag", "home.f2.title", "home.f2.body"],
    ["home.f3.tag", "home.f3.title", "home.f3.body"],
  ] as const;

  const promises = [
    ["home.p1.title", "home.p1.body", <EyeOffIcon key="eye" />],
    ["home.p2.title", "home.p2.body", <LockIcon key="lock" />],
    ["home.p3.title", "home.p3.body", <SealIcon key="seal" />],
  ] as const;

  const mainCta =
    ready && loggedIn ? (
      <ButtonLink href="/inbox" variant="stamp" className="px-6 py-3.5 text-base">
        {t("home.cta.inbox")}
      </ButtonLink>
    ) : (
      <ButtonLink href="/register" variant="stamp" className="px-6 py-3.5 text-base">
        {t("home.cta.start")}
      </ButtonLink>
    );

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className={cx(container, "grid items-center gap-14 pt-12 pb-20 md:grid-cols-2 md:pt-20 md:pb-28")}>
        <div className="flex flex-col items-start gap-7">
          <p className="text-xs font-semibold tracking-[0.25em] text-accent uppercase">{t("home.eyebrow")}</p>
          <h1 className="font-display text-5xl leading-[1.04] font-medium tracking-tight text-balance sm:text-6xl lg:text-7xl rtl:leading-[1.4]">
            {t("home.hero.before")}
            <em className="font-normal text-accent rtl:not-italic">{t("home.hero.em")}</em>
            {t("home.hero.after")}
          </h1>
          <p className="max-w-md text-lg leading-relaxed text-muted">{t("app.description")}</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            {mainCta}
            {ready && !loggedIn && (
              <Link href="/login" className="py-2 underline underline-offset-[6px] hover:text-accent">
                {t("home.cta.login")}
              </Link>
            )}
          </div>
          <p className="mt-2 inline-flex items-center gap-3 rounded-sm border-[1.5px] border-dashed border-fg/30 px-4 py-3">
            <span className="text-[11px] tracking-[0.2em] text-muted uppercase">{t("home.deliverTo")}</span>
            <span className="font-display text-lg" dir="ltr">
              /u/your-name
            </span>
          </p>
        </div>

        <LetterIllustration />
      </section>

      {/* ---------- How it works ---------- */}
      <section id="how" className={cx(container, "pb-20 md:pb-28")}>
        <h2 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">{t("home.how.title")}</h2>
        <ol className="mt-10 grid border-t-[1.5px] border-dashed border-fg/30 md:grid-cols-3">
          {steps.map(([tag, title, body], index) => (
            <li
              key={title}
              className={cx(
                "flex flex-col gap-2 py-7 md:px-8",
                index === 0 ? "md:ps-0" : "border-t border-border md:border-t-0 md:border-s",
                index === steps.length - 1 && "md:pe-0",
              )}
            >
              <span className="font-display text-lg text-accent italic rtl:not-italic">{t(tag)}</span>
              <h3 className="text-lg font-semibold">{t(title)}</h3>
              <p className="leading-relaxed text-muted">{t(body)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- Privacy promises ---------- */}
      <section className="border-y border-border/70 bg-surface">
        <div className={cx(container, "grid gap-10 py-16 md:grid-cols-[1fr_2fr] md:py-24")}>
          <div className="flex flex-col gap-4">
            <h2 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">{t("home.privacy.title")}</h2>
            <p className="max-w-xs leading-relaxed text-muted">{t("home.privacy.intro")}</p>
          </div>
          <ul className="flex flex-col">
            {promises.map(([title, body, icon], index) => (
              <li
                key={title}
                className={cx("flex gap-5 py-6", index > 0 && "border-t-[1.5px] border-dashed border-fg/20", index === 0 && "pt-0")}
              >
                <span className="mt-0.5 text-accent">{icon}</span>
                <div className="flex flex-col gap-1.5">
                  <h3 className="text-lg font-semibold">{t(title)}</h3>
                  <p className="leading-relaxed text-muted">{t(body)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- Closing call to action ---------- */}
      <section className={cx(container, "flex flex-col items-center gap-7 py-20 text-center md:py-28")}>
        <Postmark lines={[t("message.anonymous"), "tbh"]} className="size-28" />
        <h2 className="max-w-xl font-display text-4xl font-medium tracking-tight text-balance sm:text-5xl">{t("home.final.title")}</h2>
        {mainCta}
      </section>

      <footer className="border-t border-border/70">
        <div className={cx(container, "flex flex-wrap items-center justify-between gap-3 py-6 text-sm text-muted")}>
          <span className="font-display text-lg text-fg italic" dir="ltr">
            tbh<span className="text-accent">.</span>
          </span>
          <span>{t("app.tagline")}</span>
        </div>
      </footer>
    </>
  );
}

/** Two stacked letters with a stamp and a postmark. Purely decorative (the same copy is in the page). */
function LetterIllustration() {
  const { t } = useI18n();
  return (
    <div aria-hidden className="relative mx-auto h-[400px] w-full max-w-[480px] select-none sm:h-[440px]">
      <div className="absolute inset-x-6 top-2 h-[320px] -rotate-[5deg] rounded-sm border border-border/60 bg-surface shadow-letter" />
      <div className="absolute inset-x-0 top-10 flex rotate-[1.5deg] flex-col gap-5 rounded-sm border border-border/60 bg-surface p-7 shadow-letter sm:p-9">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-[11px] tracking-[0.2em] text-muted uppercase">{t("home.sample.toLabel")}</span>
            <span className="font-display text-xl" dir="ltr">
              @layla_4821
            </span>
          </div>
          <Stamp caption={t("home.stamp")} />
        </div>
        <p className="font-display text-xl leading-snug italic sm:text-2xl rtl:not-italic">{t("home.sample.body")}</p>
        <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
          <span className="text-sm text-muted">{t("home.sample.meta")}</span>
          <Postmark lines={[t("message.anonymous"), "tbh"]} />
        </div>
      </div>
    </div>
  );
}

const iconProps = {
  width: 26,
  height: 26,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

function EyeOffIcon() {
  return (
    <svg {...iconProps}>
      <path d="M17.9 17.9A10 10 0 0 1 12 20c-7 0-10-8-10-8a18 18 0 0 1 4.1-5.9M9.9 4.2A9 9 0 0 1 12 4c7 0 10 8 10 8a18 18 0 0 1-2.2 3.2M2 2l20 20" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg {...iconProps}>
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

function SealIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="5" width="18" height="14" rx="1.5" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}
