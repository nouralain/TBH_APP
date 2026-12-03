"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { titleCase } from "@/lib/format";
import type { Message } from "@/lib/types";
import { cx } from "./ui";

/** One row in the inbox / sent list. Links to the message page. */
export function MessageCard({ message, actions }: { message: Message; actions?: React.ReactNode }) {
  const { t, formatDate } = useI18n();

  const who = message.isSentByMe
    ? t("message.to", { name: titleCase(message.receiver?.userName) || "—" })
    : message.sender
      ? t("message.from", { name: titleCase(message.sender.userName) })
      : t("message.anonymous");

  return (
    <article className="group relative rounded-2xl border border-border bg-surface p-4 transition-colors hover:border-accent/50 sm:p-5">
      <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        <span
          className={cx(
            "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium",
            !message.isSentByMe && !message.sender ? "bg-surface-2 text-muted" : "bg-accent-soft text-accent",
          )}
        >
          <Avatar name={!message.isSentByMe && !message.sender ? null : (message.isSentByMe ? message.receiver?.userName : message.sender?.userName) ?? null} />
          {who}
        </span>
        <time dateTime={message.createdAt}>{formatDate(message.createdAt)}</time>
        {message.isSentByMe && (
          <span>{message.isAnonymous ? t("message.sentAnonymously") : t("message.sentWithName")}</span>
        )}
      </div>
      <h2 className="font-semibold break-words">
        <Link href={`/messages/${message._id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
          {message.title}
        </Link>
      </h2>
      <p className="mt-1 line-clamp-3 text-sm whitespace-pre-line break-words text-muted">{message.content}</p>
      {actions && <div className="relative z-[1] mt-3 flex flex-wrap gap-2">{actions}</div>}
    </article>
  );
}

export function Avatar({ name, size = "sm" }: { name: string | null; size?: "sm" | "lg" }) {
  const letter = name?.trim()[0]?.toUpperCase();
  return (
    <span
      aria-hidden
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold",
        size === "sm" ? "size-4 text-[10px]" : "size-12 text-lg",
        letter ? "bg-accent text-accent-fg" : "bg-border text-muted",
      )}
    >
      {letter ?? "?"}
    </span>
  );
}
