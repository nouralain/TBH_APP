"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { Button } from "./ui";

/** Shows https://<this site>/u/<username> with a copy button. */
export function ShareLink({ username }: { username: string }) {
  const { t } = useI18n();
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => setOrigin(window.location.origin), []);

  const url = `${origin}/u/${username}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked: the link is still selectable
    }
  };

  return (
    <div className="flex items-center gap-2 rounded-sm border-[1.5px] border-dashed border-fg/30 bg-surface p-1.5 ps-3">
      <code className="min-w-0 flex-1 truncate text-sm" dir="ltr">
        {url}
      </code>
      <Button type="button" variant="secondary" onClick={copy} className="shrink-0 px-3 py-1.5">
        {copied ? t("common.copied") : t("common.copy")}
      </Button>
    </div>
  );
}
