"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { isNavItemActive, mobileNavItems } from "@/data/nav";

export default function MobileNav() {
  const pathname = usePathname();
  const t = useTranslations();

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-primary z-50 pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-5 h-14">
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = isNavItemActive(item, pathname);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 transition-all duration-300 ${
                isActive
                  ? "text-white bg-primary-active"
                  : "text-mygray hover:text-white/80"
              }`}
            >
              <Icon
                className={`w-5 h-5 ${isActive ? "scale-100" : "scale-90"}`}
              />
              <span className="text-[11px] leading-none font-medium">{t(item.label)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
