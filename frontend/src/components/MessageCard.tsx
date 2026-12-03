"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { titleCase } from "@/lib/format";
import type { Message } from "@/lib/types";
import { StampLabel } from "./Paper";
import { cx } from "./ui";

/** One letter in the inbox / sent list. Links to the message page. */
export function MessageCard({ message, actions }: { message: Message; actions?: React.ReactNode }) {
  const { t, formatDate } = useI18n();
  const anonymousToMe = !message.isSentByMe && !message.sender;

  const who = message.isSentByMe
    ? t("message.to", { name: titleCase(message.receiver?.userName) || "—" })
    : message.sender
      ? t("message.from", { name: titleCase(message.sender.userName) })
      : null;

  return (
    <article className="relative rounded-sm border border-border/60 bg-surface p-5 shadow-letter transition-transform motion-safe:hover:-translate-y-0.5 sm:p-6">
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        {anonymousToMe ? <StampLabel>{t("message.anonymous")}</StampLabel> : <span className="font-display text-base">{who}</span>}
        {message.isSentByMe && (
          <StampLabel muted>{message.isAnonymous ? t("message.sentAnonymously") : t("message.sentWithName")}</StampLabel>
        )}
        <time dateTime={message.createdAt} className="ms-auto text-xs text-muted">
          {formatDate(message.createdAt)}
        </time>
      </div>
      <h2 className="font-display text-xl font-medium break-words">
        <Link href={`/messages/${message._id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
          {message.title}
        </Link>
      </h2>
      <p className="mt-1.5 line-clamp-3 whitespace-pre-line break-words text-muted">{message.content}</p>
      {actions && <div className="relative z-[1] mt-4 flex flex-wrap gap-2">{actions}</div>}
    </article>
  );
}

export function Avatar({ name, size = "sm" }: { name: string | null; size?: "sm" | "lg" }) {
  const letter = name?.trim()[0]?.toUpperCase();
  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full font-display font-semibold",
        size === "sm" ? "size-4 text-[10px]" : "size-12 text-xl",
        letter ? "bg-fg text-bg" : "border-2 border-dashed border-accent text-accent",
      )}
    >
      {letter ?? "?"}
    </span>
  );
}
