"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ApiError, setApiLanguage } from "./api";
import { ar, en, type DictionaryKey } from "./dictionary";
import type { Lang } from "./types";

export const LANG_STORAGE_KEY = "tbh.lang";
const dictionaries = { en, ar } as const;

type Vars = Record<string, string | number>;
type I18n = {
  lang: Lang;
  dir: "ltr" | "rtl";
  setLang: (lang: Lang) => void;
  t: (key: DictionaryKey, vars?: Vars) => string;
  /** Human message for any error thrown by api() */
  errorText: (error: unknown) => string;
  formatDate: (date: string) => string;
};

const I18nContext = createContext<I18n | null>(null);

const detectLang = (): Lang => {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === "en" || saved === "ar") return saved;
  } catch {}
  return typeof navigator !== "undefined" && navigator.language?.toLowerCase().startsWith("ar") ? "ar" : "en";
};

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  // null until the saved language is read: children wait, so their first API calls
  // already send the right Accept-Language and nothing is shown in the wrong language
  const [savedLang, setLangState] = useState<Lang | null>(null);
  const lang: Lang = savedLang ?? "en";

  // set during render so child effects see it before they run
  setApiLanguage(lang);

  useEffect(() => {
    setLangState(detectLang());
  }, []);

  useEffect(() => {
    if (!savedLang) return;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang, savedLang]);

  const setLang = useCallback((next: Lang) => {
    setApiLanguage(next);
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {}
  }, []);

  const value = useMemo<I18n>(() => {
    const t = (key: DictionaryKey, vars?: Vars) => {
      let text: string = dictionaries[lang][key] ?? en[key] ?? key;
      for (const [name, val] of Object.entries(vars ?? {})) text = text.replaceAll(`{${name}}`, String(val));
      return text;
    };

    const duration = (seconds: number) => {
      const minutes = Math.floor(seconds / 60);
      const rest = seconds % 60;
      return minutes ? `${minutes}:${String(rest).padStart(2, "0")}` : `${rest}s`;
    };

    const errorText = (error: unknown) => {
      if (error instanceof ApiError) {
        if (error.status === 0) return t("errors.network");
        if (error.status === 429 && error.retryAfter) {
          return `${error.message} ${t("errors.retryIn", { time: duration(error.retryAfter) })}`;
        }
        return error.message;
      }
      return error instanceof Error ? error.message : String(error);
    };

    const dateFormat = new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
    });

    return {
      lang,
      dir: lang === "ar" ? "rtl" : "ltr",
      setLang,
      t,
      errorText,
      formatDate: (date: string) => dateFormat.format(new Date(date)),
    };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{savedLang ? children : null}</I18nContext.Provider>;
}

export const useI18n = () => {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside <LanguageProvider>");
  return context;
};

/** mm:ss for countdowns */
export const formatCountdown = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
