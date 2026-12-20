"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Header links; the current section gets the gold underline. */
export function SiteNavLinks({ links }: { links: ReadonlyArray<readonly [string, string]> }) {
  const pathname = usePathname();
  return (
    <>
      {links.map(([href, label]) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "hidden whitespace-nowrap border-b pb-1 transition-colors md:inline",
              active
                ? "border-frmjj-gold text-frmjj-green"
                : "border-transparent text-ink/80 hover:border-frmjj-gold hover:text-ink",
            )}
          >
            {label}
          </Link>
        );
      })}
    </>
  );
}
