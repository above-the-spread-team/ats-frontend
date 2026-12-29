"use client";

import { useLocale } from "next-intl";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface NavTab<T extends string = string> {
  id: T;
  label: string;
  /** Shown after the label in a lighter weight; 0 is left out */
  count?: number;
}

export interface NavProps<T extends string = string> {
  tabs: NavTab<T>[];
  activeTab: T;
  onSelect: (tab: T) => void;
  /** Lines the row up with the page content */
  containerClassName?: string;
}

/**
 * The tab row under a page heading. The tabs share the row evenly at every width; their weight
 * never changes, so selecting one moves nothing.
 */
export default function Nav<T extends string = string>({
  tabs,
  activeTab,
  onSelect,
  containerClassName,
}: NavProps<T>) {
  const locale = useLocale();
  return (
    <div className="scrollbar-hide overflow-x-auto border-b border-border bg-card">
      <div className={cn("flex", containerClassName)}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelect(tab.id)}
              aria-current={isActive ? "true" : undefined}
              className={cn(
                "group flex h-11 flex-1 justify-center whitespace-nowrap px-1.5 text-[13px] font-semibold transition-colors -outline-offset-2 md:text-sm",
                isActive
                  ? "text-primary-font"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span
                className={cn(
                  "flex h-full items-center border-b-2 transition-colors",
                  isActive
                    ? "border-primary-font"
                    : "border-transparent group-hover:border-border",
                )}
              >
                {tab.label}
                {!!tab.count && (
                  <span className="ml-1.5 font-medium tabular-nums text-muted-foreground">
                    {formatCount(tab.count, locale)}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
