"use client";

import { useState } from "react";
import { MessageCard } from "@/components/MessageCard";
import { Pagination } from "@/components/Pagination";
import { RequireAuth } from "@/components/RequireAuth";
import { Alert, Button, Centered, PageTitle, Spinner } from "@/components/ui";
import { useI18n } from "@/lib/i18n";
import { useMessages } from "@/lib/useMessages";

// F5: read-only. The ticket mentioned edit/replace, but decision B5 removed editing
// from the API (the receiver always reads exactly what was sent).
function Sent() {
  const { t } = useI18n();
  const [page, setPage] = useState(1);
  // type 1 = messages I sent
  const { data, error, loading, reload } = useMessages("/api/messages", { type: "1", page, limit: 10 });

  return (
    <>
      <PageTitle>{t("sent.title")}</PageTitle>
      <p className="-mt-4 mb-6 text-sm text-muted">{t("sent.readOnly")}</p>

      {error ? (
        <div className="flex flex-col items-start gap-3">
          <Alert tone="error">{error}</Alert>
          <Button variant="secondary" onClick={reload}>
            {t("common.retry")}
          </Button>
        </div>
      ) : !data ? (
        <Centered>
          <Spinner />
        </Centered>
      ) : data.notes.length === 0 ? (
        <Centered>{t("sent.empty")}</Centered>
      ) : (
        <div className={loading ? "opacity-60 transition-opacity" : undefined}>
          <ul className="flex flex-col gap-3">
            {data.notes.map((message) => (
              <li key={message._id}>
                <MessageCard message={message} />
              </li>
            ))}
          </ul>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </div>
      )}
    </>
  );
}

export default function SentPage() {
  return (
    <RequireAuth>
      <Sent />
    </RequireAuth>
  );
}
