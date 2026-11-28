import { create } from "zustand";
import { STORAGE_PREFIX } from "@/domain/storage";
import { detectDefaultLocale, isLocaleId, type LocaleId, MESSAGES_BY_LOCALE, type Messages } from "@/i18n";

export type ExperienceMode = "beginner" | "pro";

const LOCALE_STORAGE_KEY = `${STORAGE_PREFIX}locale`;
const MODE_STORAGE_KEY = `${STORAGE_PREFIX}mode`;

function readInitialLocale(): LocaleId {
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (isLocaleId(saved)) return saved;
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }
  return detectDefaultLocale();
}

function readInitialMode(): ExperienceMode {
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(MODE_STORAGE_KEY);
      if (saved === "beginner" || saved === "pro") return saved;
    } catch {
      // Ignore storage errors.
    }
  }
  return "beginner";
}

function syncDocumentLang(locale: LocaleId): void {
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
  }
}

interface I18nStore {
  locale: LocaleId;
  mode: ExperienceMode;
  setLocale: (locale: LocaleId) => void;
  setMode: (mode: ExperienceMode) => void;
  toggleMode: () => void;
}

const initialLocale = readInitialLocale();
syncDocumentLang(initialLocale);

export const useI18nStore = create<I18nStore>((set, get) => ({
  locale: initialLocale,
  mode: readInitialMode(),

  setLocale: (locale) => {
    syncDocumentLang(locale);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
      } catch {
        // Ignore storage errors.
      }
    }
    set({ locale });
  },

  setMode: (mode) => {
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(MODE_STORAGE_KEY, mode);
      } catch {
        // Ignore storage errors.
      }
    }
    set({ mode });
  },

  toggleMode: () => {
    get().setMode(get().mode === "beginner" ? "pro" : "beginner");
  },
}));

export function useI18n(): {
  locale: LocaleId;
  messages: Messages;
  mode: ExperienceMode;
  isBeginner: boolean;
  setLocale: (locale: LocaleId) => void;
  setMode: (mode: ExperienceMode) => void;
  toggleMode: () => void;
} {
  const locale = useI18nStore((s) => s.locale);
  const mode = useI18nStore((s) => s.mode);
  const setLocale = useI18nStore((s) => s.setLocale);
  const setMode = useI18nStore((s) => s.setMode);
  const toggleMode = useI18nStore((s) => s.toggleMode);
  return {
    locale,
    messages: MESSAGES_BY_LOCALE[locale],
    mode,
    isBeginner: mode === "beginner",
    setLocale,
    setMode,
    toggleMode,
  };
}

export function getI18nMessages(): Messages {
  return MESSAGES_BY_LOCALE[useI18nStore.getState().locale];
}
