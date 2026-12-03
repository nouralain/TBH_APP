"use client";

import { GoogleLogin } from "@react-oauth/google";
import { useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import type { Tokens } from "@/lib/types";
import { GOOGLE_CLIENT_ID } from "./Providers";
import { Alert } from "./ui";

/** Google sign-in / sign-up. The backend verifies the idToken (WEB_CLIENT_ID must be the same client id). */
export function GoogleButton({ onSignedIn }: { onSignedIn: () => void }) {
  const { t, lang, errorText } = useI18n();
  const { signIn } = useAuth();
  const [error, setError] = useState<string | null>(null);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex w-full items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-border" />
        {t("common.or")}
        <span className="h-px flex-1 bg-border" />
      </div>
      <GoogleLogin
        locale={lang}
        text="continue_with"
        shape="pill"
        onSuccess={async ({ credential }) => {
          if (!credential) return setError(t("auth.google.failed"));
          setError(null);
          try {
            const { data } = await api<Tokens>("/api/auth/signup-with-google", {
              method: "POST",
              body: { idToken: credential },
              auth: false,
            });
            signIn(data);
            onSignedIn();
          } catch (err) {
            setError(errorText(err));
          }
        }}
        onError={() => setError(t("auth.google.failed"))}
      />
      {error && <Alert tone="error">{error}</Alert>}
    </div>
  );
}
