"use client";

import { useI18n } from "@/lib/i18n";
import { Button } from "./ui";

export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  const { t } = useI18n();
  if (pages <= 1) return null;
  return (
    <div className="mt-6 flex items-center justify-between gap-3">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <span aria-hidden className="inline-block rtl:rotate-180">←</span> {t("common.previous")}
      </Button>
      <span className="text-sm text-muted">{t("common.pageOf", { page, pages })}</span>
      <Button variant="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        {t("common.next")} <span aria-hidden className="inline-block rtl:rotate-180">→</span>
      </Button>
    </div>
  );
}
