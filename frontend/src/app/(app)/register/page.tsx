"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GoogleButton } from "@/components/GoogleButton";
import { Alert, Button, Card, Input, Select } from "@/components/ui";
import { api } from "@/lib/api";
import type { DictionaryKey } from "@/lib/dictionary";
import { useI18n } from "@/lib/i18n";
import { markOtpSent } from "@/lib/otp";
import { checks } from "@/lib/validation";

type Form = {
  userName: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone: string;
  age: string;
  gender: "male" | "female";
};
type Errors = Partial<Record<keyof Form, DictionaryKey>>;

const validate = (form: Form): Errors => {
  const errors: Errors = {};
  const set = (key: keyof Form, error: DictionaryKey | null) => {
    if (error) errors[key] = error;
  };
  set("userName", checks.userName(form.userName));
  set("email", checks.email(form.email));
  set("password", checks.newPassword(form.password));
  if (form.password !== form.confirmPassword) errors.confirmPassword = "validation.confirmPassword";
  set("phone", checks.phone(form.phone));
  set("age", checks.age(form.age));
  return errors;
};

export default function RegisterPage() {
  const { t, errorText } = useI18n();
  const router = useRouter();
  const [form, setForm] = useState<Form>({
    userName: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone: "",
    age: "",
    gender: "male",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const field = (key: keyof Form) => ({
    value: form[key],
    error: errors[key] ? t(errors[key]!) : null,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setForm((f) => ({ ...f, [key]: e.target.value }));
      if (errors[key]) setErrors((err) => ({ ...err, [key]: undefined }));
    },
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) return;

    setLoading(true);
    setServerError(null);
    // the backend matches emails exactly (no lowercasing), so only trim
    const email = form.email.trim();
    try {
      await api("/api/auth/register", {
        method: "POST",
        auth: false,
        body: {
          userName: form.userName.trim().replace(/\s+/g, " "),
          email,
          password: form.password,
          confirmPassword: form.confirmPassword,
          phone: form.phone.trim(),
          age: Number(form.age),
          gender: form.gender,
        },
      });
      markOtpSent(email);
      router.push(`/confirm-otp?email=${encodeURIComponent(email)}`);
    } catch (err) {
      setServerError(errorText(err));
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <h1 className="mb-6 font-display text-3xl font-medium tracking-tight">{t("auth.register.title")}</h1>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <Input label={t("field.userName")} hint={t("field.userName.hint")} autoComplete="name" {...field("userName")} />
          <Input label={t("field.email")} type="email" autoComplete="email" dir="ltr" {...field("email")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={t("field.password")}
              hint={t("field.password.hint")}
              type="password"
              autoComplete="new-password"
              {...field("password")}
            />
            <Input label={t("field.confirmPassword")} type="password" autoComplete="new-password" {...field("confirmPassword")} />
          </div>
          <Input
            label={t("field.phone")}
            hint={t("field.phone.hint")}
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            dir="ltr"
            {...field("phone")}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t("field.age")} type="number" inputMode="numeric" min={13} max={120} {...field("age")} />
            <Select label={t("field.gender")} {...field("gender")}>
              <option value="male">{t("field.gender.male")}</option>
              <option value="female">{t("field.gender.female")}</option>
            </Select>
          </div>
          <Alert tone="error">{serverError}</Alert>
          <Button type="submit" loading={loading} className="mt-2">
            {t("auth.register.submit")}
          </Button>
        </form>
        <div className="mt-4">
          <GoogleButton onSignedIn={() => router.push("/inbox")} />
        </div>
        <p className="mt-6 text-center text-sm text-muted">
          {t("auth.register.haveAccount")}{" "}
          <Link href="/login" className="font-medium text-accent hover:underline">
            {t("nav.login")}
          </Link>
        </p>
      </Card>
    </div>
  );
}
