"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Alert, Button, Card, Centered, Input, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { formatCountdown, useI18n } from "@/lib/i18n";
import { clearOtp, markOtpSent, otpSecondsLeft } from "@/lib/otp";
import { checks } from "@/lib/validation";

function ConfirmOtp() {
  const { t, errorText } = useI18n();
  const router = useRouter();
  const email = useSearchParams().get("email") ?? "";

  const [otp, setOtp] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  // countdown: ticks every second from the stored "sent at" time
  useEffect(() => {
    if (!email) return;
    const tick = () => setSecondsLeft(otpSecondsLeft(email));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [email]);

  if (!email) {
    return (
      <Centered>
        <Link href="/register" className="text-accent hover:underline">
          {t("auth.otp.missingEmail")}
        </Link>
      </Centered>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const invalid = checks.otp(otp);
    setFieldError(invalid ? t(invalid) : null);
    if (invalid) return;

    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      await api("/api/auth/confirm-otp", { method: "POST", auth: false, body: { email, otp: otp.trim() } });
      clearOtp(email);
      router.push(`/login?registered=1&email=${encodeURIComponent(email)}`);
    } catch (err) {
      setError(errorText(err));
      setLoading(false);
    }
  };

  const resend = async () => {
    setResending(true);
    setError(null);
    setNotice(null);
    try {
      await api("/api/auth/resend-otp", { method: "POST", auth: false, body: { email } });
      markOtpSent(email);
      setSecondsLeft(otpSecondsLeft(email));
      setOtp("");
      setNotice(t("auth.otp.resent"));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setResending(false);
    }
  };

  const expired = secondsLeft === 0;

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <h1 className="mb-2 font-display text-3xl font-medium tracking-tight">{t("auth.otp.title")}</h1>
        <p className="mb-6 text-sm text-muted">
          {t("auth.otp.body")}{" "}
          <bdi className="font-medium text-fg">{email}</bdi>
        </p>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <Input
            label={t("field.otp")}
            value={otp}
            onChange={(e) => {
              setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
              setFieldError(null);
            }}
            error={fieldError}
            inputMode="numeric"
            autoComplete="one-time-code"
            dir="ltr"
            className="text-center text-2xl tracking-[0.5em]"
            autoFocus
          />
          <p className="text-sm text-muted" aria-live="polite">
            {secondsLeft === null ? null : expired ? (
              t("auth.otp.expired")
            ) : (
              t("auth.otp.expiresIn", { time: formatCountdown(secondsLeft) })
            )}
          </p>
          <Alert tone="error">{error}</Alert>
          <Alert tone="success">{notice}</Alert>
          <Button type="submit" loading={loading} disabled={otp.length !== 6}>
            {t("auth.otp.submit")}
          </Button>
          <Button type="button" variant="secondary" onClick={resend} loading={resending} disabled={!expired}>
            {t("auth.otp.resend")}
            {!expired && secondsLeft !== null && (
              <span className="tabular-nums text-muted" dir="ltr">
                ({formatCountdown(secondsLeft)})
              </span>
            )}
          </Button>
        </form>
        <p className="mt-6 text-center text-sm">
          <Link href="/register" className="text-accent hover:underline">
            {t("auth.otp.wrongEmail")}
          </Link>
        </p>
      </Card>
    </div>
  );
}

export default function ConfirmOtpPage() {
  return (
    <Suspense
      fallback={
        <Centered>
          <Spinner />
        </Centered>
      }
    >
      <ConfirmOtp />
    </Suspense>
  );
}
