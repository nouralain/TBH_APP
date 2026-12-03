"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/MessageCard";
import { Alert, Button, ButtonLink, Card, Centered, Input, Spinner, Textarea, Toggle } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { titleCase } from "@/lib/format";
import { LIMITS, type PublicProfile } from "@/lib/types";

type Load = { state: "loading" } | { state: "error"; message: string; notFound: boolean } | { state: "ok"; user: PublicProfile };

export default function SendMessagePage() {
  const { t, errorText } = useI18n();
  const { ready, loggedIn, profile } = useAuth();
  const username = decodeURIComponent(useParams<{ username: string }>().username ?? "").toLowerCase();

  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [anonymous, setAnonymous] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [retryUntil, setRetryUntil] = useState(0);
  const [, forceTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoad({ state: "loading" });
    api<PublicProfile>(`/api/users/public/${encodeURIComponent(username)}`, { auth: false })
      .then(({ data }) => !cancelled && setLoad({ state: "ok", user: data }))
      .catch((err) => {
        if (cancelled) return;
        const notFound = err instanceof ApiError && (err.status === 404 || err.status === 400);
        setLoad({ state: "error", notFound, message: notFound ? t("send.notFound") : errorText(err) });
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the link changes
  }, [username]);

  // re-render every second while rate limited, so the button unlocks by itself
  useEffect(() => {
    if (retryUntil <= Date.now()) return;
    const timer = setInterval(() => {
      forceTick((n) => n + 1);
      if (Date.now() >= retryUntil) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [retryUntil]);

  if (load.state === "loading" || !ready) {
    return (
      <Centered>
        <Spinner />
      </Centered>
    );
  }
  if (load.state === "error") {
    return (
      <Centered>
        <div className="flex flex-col items-center gap-4 text-center">
          <p>{load.message}</p>
          <ButtonLink href="/" variant="secondary">
            {t("common.back")}
          </ButtonLink>
        </div>
      </Centered>
    );
  }

  const receiver = load.user;
  const name = titleCase(receiver.userName);
  const isSelf = loggedIn && profile?.username === receiver.username;
  // guests are always anonymous; a receiver who turned anonymous off only gets named messages
  const forcedAnonymous = !loggedIn;
  const anonymousAllowed = receiver.allowAnonymousMessages;
  const isAnonymous = forcedAnonymous ? true : anonymousAllowed ? anonymous : false;
  const guestCantSend = !loggedIn && !anonymousAllowed;
  const rateLimited = retryUntil > Date.now();

  const titleLen = title.trim().length;
  const contentLen = content.trim().length;
  const valid = titleLen > 0 && titleLen <= LIMITS.TITLE_MAX && contentLen > 0 && contentLen <= LIMITS.CONTENT_MAX;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || guestCantSend || isSelf) return;
    setSending(true);
    setError(null);
    try {
      await api("/api/messages", {
        method: "POST",
        body: {
          title: title.trim(),
          content: content.trim(),
          receiverUsername: receiver.username,
          ...(loggedIn ? { isAnonymous } : {}),
        },
      });
      setSent(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 429 && err.retryAfter) {
        setRetryUntil(Date.now() + err.retryAfter * 1000);
      }
      setError(errorText(err));
    } finally {
      setSending(false);
    }
  };

  const header = (
    <div className="mb-6 flex items-center gap-4">
      <Avatar name={name} size="lg" />
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight">{t("send.title", { name })}</h1>
        <p className="text-sm text-muted" dir="ltr">
          {t("send.subtitle", { username: receiver.username })}
        </p>
      </div>
    </div>
  );

  if (sent) {
    return (
      <div className="mx-auto max-w-lg">
        <Card className="text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-success-soft text-2xl text-success">
            ✓
          </div>
          <h1 className="text-xl font-semibold">{t("send.success.title")}</h1>
          <p className="mt-1 text-muted">{t("send.success.body", { name })}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                setSent(false);
                setTitle("");
                setContent("");
              }}
            >
              {t("send.success.again")}
            </Button>
            {!loggedIn && <ButtonLink href="/register">{t("send.success.own")}</ButtonLink>}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg">
      <Card>
        {header}

        {isSelf ? (
          <Alert tone="info">{t("send.self")}</Alert>
        ) : guestCantSend ? (
          <div className="flex flex-col gap-4">
            <Alert tone="warning">
              {t("send.guestBlocked", { name })}
            </Alert>
            <ButtonLink href={`/login?next=${encodeURIComponent(`/u/${receiver.username}`)}`}>{t("nav.login")}</ButtonLink>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="flex flex-col gap-4">
            <Input
              label={t("field.title")}
              value={title}
              maxLength={LIMITS.TITLE_MAX + 20}
              counter={{ value: title.trim().length, max: LIMITS.TITLE_MAX }}
              onChange={(e) => setTitle(e.target.value)}
            />
            <Textarea
              label={t("field.content")}
              value={content}
              rows={6}
              counter={{ value: content.trim().length, max: LIMITS.CONTENT_MAX }}
              onChange={(e) => setContent(e.target.value)}
            />

            <div className="rounded-md bg-surface-2 p-4">
              <Toggle
                label={t("send.anonymous")}
                checked={isAnonymous}
                disabled={forcedAnonymous || !anonymousAllowed}
                onChange={setAnonymous}
                hint={
                  forcedAnonymous
                    ? t("send.anonymous.guestHint")
                    : !anonymousAllowed
                      ? t("send.anonymous.disabled", { name })
                      : isAnonymous
                        ? t("send.anonymous.onHint", { name })
                        : t("send.anonymous.offHint", { name })
                }
              />
              {!loggedIn && (
                <Link
                  href={`/login?next=${encodeURIComponent(`/u/${receiver.username}`)}`}
                  className="mt-3 inline-block text-sm font-medium text-accent hover:underline"
                >
                  {t("send.loginToName")}
                </Link>
              )}
            </div>
            {isAnonymous && <p className="text-xs text-muted">{t("send.anonymousRules")}</p>}

            <Alert tone="error">{error}</Alert>
            <Button type="submit" loading={sending} disabled={!valid || rateLimited}>
              {sending ? t("send.sending") : t("send.submit")}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
