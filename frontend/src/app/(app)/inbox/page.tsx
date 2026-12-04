"use client";

import { useEffect, useState } from "react";
import { MessageCard } from "@/components/MessageCard";
import { Pagination } from "@/components/Pagination";
import { RequireAuth } from "@/components/RequireAuth";
import { ShareLink } from "@/components/ShareLink";
import { Alert, Button, Centered, PageTitle, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { LIMITS } from "@/lib/types";
import { useMessages } from "@/lib/useMessages";

const PAGE_SIZE = 10;

function Inbox() {
  const { t, errorText } = useI18n();
  const { profile } = useAuth();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  // debounce the search box, and go back to page 1 for a new search
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, error, loading, reload } = useMessages("/api/messages/paginate-sort", {
    page,
    limit: PAGE_SIZE,
    search: search || undefined,
  });

  const remove = async (id: string) => {
    if (!window.confirm(t("message.delete.confirm"))) return;
    setDeleting(id);
    setActionError(null);
    try {
      await api(`/api/messages/${id}`, { method: "DELETE" });
      // the last item of a page -> go back one page
      if (data && data.notes.length === 1 && page > 1) setPage(page - 1);
      else await reload();
    } catch (err) {
      setActionError(errorText(err));
    } finally {
      setDeleting(null);
    }
  };

  return (
    <>
      <PageTitle>{t("inbox.title")}</PageTitle>

      {profile?.username && (
        <div className="mb-6">
          <p className="mb-2 text-sm text-muted">{t("inbox.shareHint")}</p>
          <ShareLink username={profile.username} />
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={searchInput}
          maxLength={LIMITS.SEARCH_MAX}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={t("inbox.search")}
          aria-label={t("inbox.search")}
          className="w-full rounded-lg border border-border bg-surface px-3 py-2 placeholder:text-muted focus:border-accent focus:ring-2 focus:ring-accent/30 focus:outline-none sm:max-w-xs"
        />
        {data && <span className="text-sm text-muted">{data.total === 1 ? t("inbox.countOne") : t("inbox.count", { total: data.total })}</span>}
      </div>

      <div className="mb-4 flex flex-col gap-2">
        <Alert tone="error">{actionError}</Alert>
      </div>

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
        <Centered>{search ? t("inbox.emptySearch", { search }) : t("inbox.empty")}</Centered>
      ) : (
        <div className={loading ? "opacity-60 transition-opacity" : undefined}>
          <ul className="flex flex-col gap-3">
            {data.notes.map((message) => (
              <li key={message._id}>
                <MessageCard
                  message={message}
                  actions={
                    <Button
                      variant="ghost"
                      className="px-2 py-1 text-xs text-danger"
                      loading={deleting === message._id}
                      onClick={() => remove(message._id)}
                    >
                      {t("common.delete")}
                    </Button>
                  }
                />
              </li>
            ))}
          </ul>
          <Pagination page={data.page} pages={data.pages} onChange={setPage} />
        </div>
      )}
    </>
  );
}

export default function InboxPage() {
  return (
    <RequireAuth>
      <Inbox />
    </RequireAuth>
  );
}
