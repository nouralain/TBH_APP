"use client";

import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { ShareLink } from "@/components/ShareLink";
import { Alert, Button, Card, Centered, Input, Select, Spinner, Toggle } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { DictionaryKey } from "@/lib/dictionary";
import { titleCase } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Profile } from "@/lib/types";
import { checks } from "@/lib/validation";

const GOOGLE_PROVIDER = 1;

type Form = { userName: string; username: string; phone: string; age: string; gender: "male" | "female" };

const toForm = (p: Profile): Form => ({
  userName: titleCase(p.userName),
  username: p.username ?? "",
  phone: p.phone ?? "",
  age: p.age ? String(p.age) : "",
  gender: p.gender === 1 ? "female" : "male",
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </Card>
  );
}

function ProfileForm({ profile }: { profile: Profile }) {
  const { t, errorText } = useI18n();
  const { reloadProfile } = useAuth();
  const initial = toForm(profile);
  const [form, setForm] = useState<Form>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, DictionaryKey>>>({});
  const [status, setStatus] = useState<{ tone: "error" | "success" | "info"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // a newer profile arrived (after saving) -> show it
  useEffect(() => setForm(toForm(profile)), [profile]);

  const field = (key: keyof Form) => ({
    value: form[key],
    error: errors[key] ? t(errors[key]!) : null,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setForm((f) => ({ ...f, [key]: e.target.value }));
      setErrors((err) => ({ ...err, [key]: undefined }));
    },
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    // only send what changed (PATCH needs at least one field)
    const changed: Record<string, unknown> = {};
    const found: typeof errors = {};
    const userName = form.userName.trim().replace(/\s+/g, " ");
    if (userName.toLowerCase() !== initial.userName.toLowerCase()) {
      found.userName = checks.userName(userName) ?? undefined;
      changed.userName = userName;
    }
    if (form.username.trim().toLowerCase() !== initial.username) {
      found.username = checks.username(form.username) ?? undefined;
      changed.username = form.username.trim().toLowerCase();
    }
    if (form.phone.trim() !== initial.phone) {
      found.phone = checks.phone(form.phone) ?? undefined;
      changed.phone = form.phone.trim();
    }
    if (form.age !== initial.age) {
      found.age = checks.age(form.age) ?? undefined;
      changed.age = Number(form.age);
    }
    if (form.gender !== initial.gender) changed.gender = form.gender;

    setErrors(found);
    if (Object.values(found).some(Boolean)) return;
    if (!Object.keys(changed).length) return setStatus({ tone: "info", text: t("settings.profile.nothing") });

    setSaving(true);
    setStatus(null);
    try {
      await api("/api/users", { method: "PATCH", body: changed });
      await reloadProfile();
      setStatus({ tone: "success", text: t("settings.profile.saved") });
    } catch (err) {
      setStatus({ tone: "error", text: errorText(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Input label={t("field.email")} value={profile.email} disabled dir="ltr" readOnly />
      {profile.provider === GOOGLE_PROVIDER && <p className="-mt-2 text-xs text-muted">{t("settings.google")}</p>}
      <Input label={t("field.userName")} hint={t("field.userName.hint")} autoComplete="name" {...field("userName")} />
      <Input label={t("field.username")} hint={t("field.username.hint")} dir="ltr" autoCapitalize="none" {...field("username")} />
      <Input label={t("field.phone")} hint={t("field.phone.hint")} type="tel" inputMode="numeric" dir="ltr" {...field("phone")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label={t("field.age")} type="number" inputMode="numeric" min={13} max={120} {...field("age")} />
        <Select label={t("field.gender")} {...field("gender")}>
          <option value="male">{t("field.gender.male")}</option>
          <option value="female">{t("field.gender.female")}</option>
        </Select>
      </div>
      {status && <Alert tone={status.tone}>{status.text}</Alert>}
      <Button type="submit" loading={saving} className="self-start">
        {saving ? t("common.saving") : t("common.save")}
      </Button>
    </form>
  );
}

function Settings() {
  const { t, errorText } = useI18n();
  const { profile, reloadProfile, signOut, endSession } = useAuth();

  const [privacyError, setPrivacyError] = useState<string | null>(null);
  const [privacyNotice, setPrivacyNotice] = useState<string | null>(null);
  const [togglingAnon, setTogglingAnon] = useState(false);
  const [unblocking, setUnblocking] = useState(false);
  const [loggingOut, setLoggingOut] = useState<"one" | "all" | null>(null);
  const [confirmWord, setConfirmWord] = useState("");
  const [password, setPassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (!profile) {
    return (
      <Centered>
        <Spinner />
      </Centered>
    );
  }

  const allowAnonymous = profile.allowAnonymousMessages !== false;
  const word = t("settings.danger.word");
  // password accounts prove it's them; Google accounts need a recent login (the server checks)
  const needsPassword = profile.provider !== GOOGLE_PROVIDER;
  const canDelete = confirmWord === word && (!needsPassword || password.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-3xl font-medium tracking-tight">{t("settings.title")}</h1>

      <Section title={t("settings.share.title")}>
        {profile.username ? (
          <>
            <p className="mb-3 text-sm text-muted">{t("settings.share.body")}</p>
            <ShareLink username={profile.username} />
          </>
        ) : (
          <p className="text-sm text-muted">{t("settings.share.noUsername")}</p>
        )}
      </Section>

      <Section title={t("settings.profile.title")}>
        <ProfileForm profile={profile} />
      </Section>

      <Section title={t("settings.privacy.title")}>
        <div className="flex flex-col gap-5">
          <Toggle
            label={t("settings.privacy.anonymous")}
            hint={t("settings.privacy.anonymousHint")}
            checked={allowAnonymous}
            disabled={togglingAnon}
            onChange={async (checked) => {
              setTogglingAnon(true);
              setPrivacyError(null);
              setPrivacyNotice(null);
              try {
                await api("/api/users", { method: "PATCH", body: { allowAnonymousMessages: checked } });
                await reloadProfile();
              } catch (err) {
                setPrivacyError(errorText(err));
              } finally {
                setTogglingAnon(false);
              }
            }}
          />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-sm text-muted">{t("settings.privacy.blocked", { count: profile.blockedCount ?? 0 })}</p>
            <Button
              variant="secondary"
              loading={unblocking}
              disabled={!profile.blockedCount}
              onClick={async () => {
                setUnblocking(true);
                setPrivacyError(null);
                setPrivacyNotice(null);
                try {
                  await api("/api/users/blocked", { method: "DELETE" });
                  await reloadProfile();
                  setPrivacyNotice(t("settings.privacy.unblockedAll"));
                } catch (err) {
                  setPrivacyError(errorText(err));
                } finally {
                  setUnblocking(false);
                }
              }}
            >
              {t("settings.privacy.unblockAll")}
            </Button>
          </div>
          <Alert tone="error">{privacyError}</Alert>
          <Alert tone="success">{privacyNotice}</Alert>
        </div>
      </Section>

      <Section title={t("settings.sessions.title")}>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            loading={loggingOut === "one"}
            onClick={async () => {
              setLoggingOut("one");
              await signOut();
            }}
          >
            {t("settings.sessions.logout")}
          </Button>
          <Button
            variant="secondary"
            loading={loggingOut === "all"}
            onClick={async () => {
              setLoggingOut("all");
              await signOut({ allDevices: true });
            }}
          >
            {t("settings.sessions.logoutAll")}
          </Button>
        </div>
      </Section>

      <Card className="border-danger/40">
        <h2 className="mb-2 text-lg font-semibold text-danger">{t("settings.danger.title")}</h2>
        <p className="mb-4 text-sm text-muted">{t("settings.danger.body")}</p>
        <form
          className="flex flex-col gap-3 sm:max-w-sm"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!canDelete) return;
            setDeleting(true);
            setDeleteError(null);
            try {
              await api("/api/users", { method: "DELETE", body: needsPassword ? { password } : {} });
              endSession("/");
            } catch (err) {
              setDeleteError(errorText(err));
              setDeleting(false);
            }
          }}
        >
          <Input
            label={t("settings.danger.confirmLabel", { word })}
            value={confirmWord}
            dir="ltr"
            autoComplete="off"
            onChange={(e) => setConfirmWord(e.target.value)}
          />
          {needsPassword && (
            <Input
              label={t("settings.danger.password")}
              type="password"
              value={password}
              dir="ltr"
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
          <Alert tone="error">{deleteError}</Alert>
          <Button type="submit" variant="danger" loading={deleting} disabled={!canDelete} className="self-start">
            {t("settings.danger.submit")}
          </Button>
        </form>
      </Card>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <RequireAuth>
      <Settings />
    </RequireAuth>
  );
}
