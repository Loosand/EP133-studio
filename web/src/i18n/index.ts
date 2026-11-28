import {
  type Ep133ControlDoc,
  type Ep133ControlId,
  enMessages,
  type HoverTipContent,
  type Messages,
  type TermTipContent,
} from "@/i18n/locales/en";
import { zhCNMessages } from "@/i18n/locales/zh-CN";

export type LocaleId = "zh-CN" | "en";
export type HoverTipId = keyof Messages["hoverTips"];
export type TermId = keyof Messages["terms"];
export type { Ep133ControlDoc, Ep133ControlId, HoverTipContent, Messages, TermTipContent };

export const MESSAGES_BY_LOCALE: Record<LocaleId, Messages> = {
  "zh-CN": zhCNMessages,
  en: enMessages,
};

export const LOCALE_OPTIONS: ReadonlyArray<{ id: LocaleId; label: string; shortLabel: string }> = [
  { id: "zh-CN", label: zhCNMessages.meta.label, shortLabel: zhCNMessages.meta.shortLabel },
  { id: "en", label: enMessages.meta.label, shortLabel: enMessages.meta.shortLabel },
];

export function isLocaleId(value: string | null | undefined): value is LocaleId {
  return value === "zh-CN" || value === "en";
}

export function detectDefaultLocale(): LocaleId {
  if (typeof navigator !== "undefined") {
    const lang = navigator.language?.toLowerCase() ?? "";
    if (lang.startsWith("zh")) return "zh-CN";
  }
  return "en";
}
