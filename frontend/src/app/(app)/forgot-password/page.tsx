"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Alert, Button, Card, Centered, Input, Spinner } from "@/components/ui";
import { api, endLocalSession } from "@/lib/api";
import type { DictionaryKey } from "@/lib/dictionary";
import { formatCountdown, useI18n } from "@/lib/i18n";
import { markResetSent, resetCooldownLeft } from "@/lib/otp";
import { checks } from "@/lib/validation";

const requestCode = async (email: string) => {
  await api("/api/auth/forgot-password", { method: "POST", auth: false, body: { email } });
  markResetSent(email);
};

/** step 1: which account? */
function RequestStep() {
  const { t, errorText } = useI18n();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<DictionaryKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const invalid = checks.email(email);
    setFieldError(invalid);
    if (invalid) return;

    setLoading(true);
    setError(null);
    const address = email.trim().toLowerCase();
    try {
      await requestCode(address);
      router.push(`/forgot-password?email=${encodeURIComponent(address)}`);
    } catch (err) {
      setError(errorText(err));
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="text-sm text-muted">{t("auth.forgot.body")}</p>
      <Input
        label={t("field.email")}
        type="email"
        autoComplete="email"
        dir="ltr"
        value={email}
        error={fieldError ? t(fieldError) : null}
        onChange={(e) => setEmail(e.target.value)}
        autoFocus
      />
      <Alert tone="error">{error}</Alert>
      <Button type="submit" loading={loading}>
        {t("auth.forgot.submit")}
      </Button>
    </form>
  );
}

type Errors = { otp?: DictionaryKey; password?: DictionaryKey; confirmPassword?: DictionaryKey };

/** step 2: code + new password */
function ResetStep({ email }: { email: string }) {
  const { t, errorText } = useI18n();
  const router = useRouter();
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    const tick = () => setCooldown(resetCooldownLeft(email));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [email]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found: Errors = {
      otp: checks.otp(otp) ?? undefined,
      password: checks.newPassword(password) ?? undefined,
      confirmPassword: password === confirmPassword ? undefined : "validation.confirmPassword",
    };
    setErrors(found);
    if (found.otp || found.password || found.confirmPassword) return;

    setLoading(true);
    setError(null);
    try {
      await api("/api/auth/reset-password", {
        method: "POST",
        auth: false,
        body: { email, otp, password, confirmPassword },
      });
      // the server ended every session; forget this browser's marker too
      endLocalSession();
      router.push(`/login?reset=1&email=${encodeURIComponent(email)}`);
    } catch (err) {
      setError(errorText(err));
      setLoading(false);
    }
  };

  const resend = async () => {
    setResending(true);
    setError(null);
    try {
      await requestCode(email);
      setCooldown(resetCooldownLeft(email));
      setOtp("");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setResending(false);
    }
  };

  const message = (key?: DictionaryKey) => (key ? t(key) : null);

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        {t("auth.forgot.sent")} <bdi className="font-medium text-fg">{email}</bdi>
      </p>
      <Input
        label={t("field.otp")}
        value={otp}
        onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
        error={message(errors.otp)}
        inputMode="numeric"
        autoComplete="one-time-code"
        dir="ltr"
        className="text-center text-2xl tracking-[0.5em]"
        autoFocus
      />
      <Input
        label={t("auth.forgot.newPassword")}
        type="password"
        autoComplete="new-password"
        value={password}
        error={message(errors.password)}
        onChange={(e) => setPassword(e.target.value)}
      />
      <Input
        label={t("field.confirmPassword")}
        type="password"
        autoComplete="new-password"
        value={confirmPassword}
        error={message(errors.confirmPassword)}
        onChange={(e) => setConfirmPassword(e.target.value)}
      />
      <Alert tone="error">{error}</Alert>
      <Button type="submit" loading={loading}>
        {t("auth.forgot.change")}
      </Button>
      <Button type="button" variant="secondary" onClick={resend} loading={resending} disabled={cooldown > 0}>
        {t("auth.otp.resend")}
        {cooldown > 0 && (
          <span className="tabular-nums text-muted" dir="ltr">
            ({formatCountdown(cooldown)})
          </span>
        )}
      </Button>
      <Link href="/forgot-password" className="text-center text-sm text-accent hover:underline">
        {t("auth.forgot.otherEmail")}
      </Link>
    </form>
  );
}

function ForgotPassword() {
  const { t } = useI18n();
  const email = useSearchParams().get("email");

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <h1 className="mb-6 font-display text-3xl font-medium tracking-tight">{t("auth.forgot.title")}</h1>
        {email ? <ResetStep key={email} email={email} /> : <RequestStep />}
        <p className="mt-6 text-center text-sm">
          <Link href="/login" className="text-accent hover:underline">
            {t("auth.forgot.backToLogin")}
          </Link>
        </p>
      </Card>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <Centered>
          <Spinner />
        </Centered>
      }
    >
      <ForgotPassword />
    </Suspense>
  );
}
