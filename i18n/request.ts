import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale } from "./config";
import { loadMessages } from "./messages";

/** Bahasa dibaca dari cookie (tanpa awalan bahasa di URL). */
export default getRequestConfig(async () => {
  const c = (await cookies()).get(LOCALE_COOKIE)?.value;
  const locale = isLocale(c) ? c : DEFAULT_LOCALE;
  return {
    locale,
    messages: await loadMessages(locale),
    timeZone: "Asia/Jakarta",
    // Kunci yang hilang tidak boleh merusak halaman: cukup dicatat saat development.
    onError(e) {
      if (process.env.NODE_ENV !== "production") console.warn("[i18n]", e.message);
    },
    getMessageFallback: ({ namespace, key }) => [namespace, key].filter(Boolean).join("."),
  };
});
