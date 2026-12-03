"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { useI18n } from "./i18n";
import type { MessagePage } from "./types";

/** Loads one page of a message list endpoint, reloads when the path / query change. */
export function useMessages(path: string, query: Record<string, string | number | undefined>) {
  const { errorText } = useI18n();
  const [data, setData] = useState<MessagePage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const key = JSON.stringify(query);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api<MessagePage>(path, { query: JSON.parse(key) });
      setData(data);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, [path, key, errorText]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, error, loading, reload: load, setData };
}
