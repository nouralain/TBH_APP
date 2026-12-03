"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/MessageCard";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Button, ButtonLink, Card, Centered, Spinner, Textarea } from "@/components/ui";
import { api } from "@/lib/api";
import { titleCase } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { LIMITS, type Message } from "@/lib/types";

function MessageView() {
  const { t, errorText, formatDate } = useI18n();
  const router = useRouter();
  const { id } = useParams<{ id: string }>();

  const [message, setMessage] = useState<Message | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<"delete" | "block" | "unblock" | "report" | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");

  useEffect(() => {
    api<Message>(`/api/messages/${id}`)
      .then(({ data }) => setMessage(data))
      .catch((err) => setLoadError(errorText(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per id
  }, [id]);

  if (loadError) {
    return (
      <Centered>
        <div className="flex flex-col items-center gap-4 text-center">
          <p>{loadError}</p>
          <ButtonLink href="/inbox" variant="secondary">
            {t("common.back")}
          </ButtonLink>
        </div>
      </Centered>
    );
  }
  if (!message) {
    return (
      <Centered>
        <Spinner />
      </Centered>
    );
  }

  const run = async (action: NonNullable<typeof busy>, fn: () => Promise<string | void>) => {
    setBusy(action);
    setError(null);
    setNotice(null);
    try {
      const done = await fn();
      if (done) setNotice(done);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  };

  const isReceiver = !message.isSentByMe;
  const otherName = message.isSentByMe
    ? titleCase(message.receiver?.userName)
    : message.sender
      ? titleCase(message.sender.userName)
      : null;

  return (
    <div className="mx-auto max-w-2xl">
      <Link href={message.isSentByMe ? "/sent" : "/inbox"} className="mb-4 inline-flex text-sm text-muted hover:text-fg">
        <span aria-hidden className="me-1 inline-block rtl:rotate-180">
          ←
        </span>
        {t("common.back")}
      </Link>

      <Card>
        <div className="mb-5 flex items-center gap-3">
          <Avatar name={otherName} size="lg" />
          <div>
            <p className="font-medium">
              {message.isSentByMe
                ? t("message.to", { name: otherName ?? "—" })
                : otherName
                  ? t("message.from", { name: otherName })
                  : t("message.anonymous")}
            </p>
            <p className="text-sm text-muted">
              <time dateTime={message.createdAt}>{formatDate(message.createdAt)}</time>
              {message.isSentByMe && (
                <> · {message.isAnonymous ? t("message.sentAnonymously") : t("message.sentWithName")}</>
              )}
            </p>
          </div>
        </div>

        <h1 className="font-display text-2xl font-medium break-words">{message.title}</h1>
        <p className="mt-4 font-display text-lg whitespace-pre-line break-words leading-relaxed">{message.content}</p>

        {isReceiver && (
          <div className="mt-6 flex flex-col gap-4 border-t border-border pt-5">
            <Alert tone="error">{error}</Alert>
            <Alert tone="success">{notice}</Alert>

            <div className="flex flex-wrap gap-2">
              {blocked ? (
                <Button
                  variant="secondary"
                  loading={busy === "unblock"}
                  onClick={() =>
                    run("unblock", async () => {
                      await api(`/api/messages/${message._id}/block-sender`, { method: "DELETE" });
                      setBlocked(false);
                      return t("message.unblocked");
                    })
                  }
                >
                  {t("message.unblock")}
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  loading={busy === "block"}
                  onClick={() =>
                    run("block", async () => {
                      await api(`/api/messages/${message._id}/block-sender`, { method: "POST" });
                      setBlocked(true);
                      return t("message.blocked");
                    })
                  }
                >
                  {t("message.block")}
                </Button>
              )}
              <Button variant="secondary" onClick={() => setReporting((r) => !r)} aria-expanded={reporting}>
                {t("message.report")}
              </Button>
              <Button
                variant="danger"
                className="ms-auto"
                loading={busy === "delete"}
                onClick={() => {
                  if (!window.confirm(t("message.delete.confirm"))) return;
                  run("delete", async () => {
                    await api(`/api/messages/${message._id}`, { method: "DELETE" });
                    router.replace("/inbox");
                  });
                }}
              >
                {t("common.delete")}
              </Button>
            </div>

            {reporting && (
              <form
                className="flex flex-col gap-3 rounded-md bg-surface-2 p-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  run("report", async () => {
                    const trimmed = reason.trim();
                    await api(`/api/messages/${message._id}/report`, {
                      method: "POST",
                      body: trimmed ? { reason: trimmed } : {},
                    });
                    setReporting(false);
                    setReason("");
                    return t("message.reported");
                  });
                }}
              >
                <Textarea
                  label={t("message.report.reason")}
                  value={reason}
                  rows={3}
                  className="min-h-20"
                  counter={{ value: reason.trim().length, max: LIMITS.REPORT_REASON_MAX }}
                  onChange={(e) => setReason(e.target.value)}
                />
                <div className="flex gap-2">
                  <Button
                    type="submit"
                    loading={busy === "report"}
                    disabled={reason.trim().length > LIMITS.REPORT_REASON_MAX}
                  >
                    {t("message.report.submit")}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setReporting(false)}>
                    {t("common.cancel")}
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

export default function MessagePage() {
  return (
    <RequireAuth>
      <MessageView />
    </RequireAuth>
  );
}
