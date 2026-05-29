"use server";

import { cookies } from "next/headers";
import { locales } from "@/i18n/config";

export async function setLocaleAction(locale: string) {
  if (!locales.includes(locale as (typeof locales)[number])) return;
  const cookieStore = await cookies();
  cookieStore.set("locale", locale, { path: "/", maxAge: 365 * 24 * 60 * 60 });
}
