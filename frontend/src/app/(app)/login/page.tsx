"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { GoogleButton } from "@/components/GoogleButton";
import { safeNext } from "@/components/RequireAuth";
import { Alert, Button, Card, Centered, Input, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { checks } from "@/lib/validation";

function Login() {
  const { t, errorText } = useI18n();
  const { ready, loggedIn, signIn } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));

  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // already logged in (or just logged in) -> continue
  useEffect(() => {
    if (ready && loggedIn) router.replace(next);
  }, [ready, loggedIn, next, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailError = checks.email(email);
    const found = {
      email: emailError ? t(emailError) : undefined,
      password: password ? undefined : t("validation.required"),
    };
    setErrors(found);
    if (found.email || found.password) return;

    setLoading(true);
    setError(null);
    try {
      await api("/api/auth/login", {
        method: "POST",
        auth: false,
        body: { email: email.trim(), password },
      });
      signIn();
    } catch (err) {
      setError(errorText(err));
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <h1 className="mb-6 font-display text-3xl font-medium tracking-tight">{t("auth.login.title")}</h1>
        {params.get("registered") && (
          <div className="mb-4">
            <Alert tone="success">{t("auth.login.registered")}</Alert>
          </div>
        )}
        {params.get("reset") && (
          <div className="mb-4">
            <Alert tone="success">{t("auth.login.reset")}</Alert>
          </div>
        )}
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <Input
            label={t("field.email")}
            type="email"
            autoComplete="email"
            dir="ltr"
            value={email}
            error={errors.email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input
            label={t("field.password")}
            type="password"
            autoComplete="current-password"
            value={password}
            error={errors.password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Link href="/forgot-password" className="self-start text-sm text-accent hover:underline">
            {t("auth.login.forgot")}
          </Link>
          <Alert tone="error">{error}</Alert>
          <Button type="submit" loading={loading} className="mt-2">
            {t("auth.login.submit")}
          </Button>
        </form>
        <div className="mt-4">
          <GoogleButton onSignedIn={() => router.replace(next)} />
        </div>
        <p className="mt-6 text-center text-sm text-muted">
          {t("auth.login.noAccount")}{" "}
          <Link href="/register" className="font-medium text-accent hover:underline">
            {t("nav.register")}
          </Link>
        </p>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <Centered>
          <Spinner />
        </Centered>
      }
    >
      <Login />
    </Suspense>
  );
}
