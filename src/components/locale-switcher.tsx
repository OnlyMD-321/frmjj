"use client";

import { useLocale } from "next-intl";
import { Globe } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { locales, localeLabels, type AppLocale } from "@/i18n/routing";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Switches locale while preserving the current route (and RTL for Arabic). */
export function LocaleSwitcher() {
  const active = useLocale();
  const router = useRouter();
  const pathname = usePathname();

  function onChange(next: string) {
    // usePathname() returns the concrete path without the locale prefix;
    // re-navigate to it under the chosen locale.
    router.replace(pathname, { locale: next as AppLocale });
  }

  return (
    <Select value={active} onValueChange={onChange}>
      <SelectTrigger
        aria-label="Language"
        className="h-9 w-auto gap-1.5 border-frmjj-gold/40 px-2.5"
      >
        <Globe size={15} className="text-frmjj-green" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {locales.map((l) => (
          <SelectItem key={l} value={l}>
            {localeLabels[l]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
