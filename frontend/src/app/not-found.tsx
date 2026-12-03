"use client";

import { ButtonLink, Centered } from "@/components/ui";
import { useI18n } from "@/lib/i18n";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <Centered>
      <div className="flex flex-col items-center gap-4">
        <p>{t("errors.notFound")}</p>
        <ButtonLink href="/" variant="secondary">
          {t("common.back")}
        </ButtonLink>
      </div>
    </Centered>
  );
}
