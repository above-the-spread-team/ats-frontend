"use client";

import { useSearchParams } from "next/navigation";
import { useRouter, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export interface NavTab<T extends string = string> {
  id: T;
  label: string;
}

export interface NavProps<T extends string = string> {
  tabs: NavTab<T>[];
  activeTab: T;
  setActiveTab: (tab: T) => void;
  // URL handling
  basePath?: string;
  preserveParams?: boolean;
  additionalParams?: Record<string, string>;
  /** Lines the row up with the page content */
  containerClassName?: string;
}

export default function Nav<T extends string = string>({
  tabs,
  activeTab,
  setActiveTab,
  basePath,
  preserveParams = false,
  additionalParams = {},
  containerClassName,
}: NavProps<T>) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const handleTabChange = (tab: T) => {
    // Update URL first - the useEffect in parent will sync state from URL
    // This prevents race conditions and flickering
    let params: URLSearchParams;
    if (preserveParams) {
      params = new URLSearchParams(searchParams.toString());
    } else {
      params = new URLSearchParams();
    }

    // Add additional params
    Object.entries(additionalParams).forEach(([key, value]) => {
      params.set(key, value);
    });

    // Set tab param
    params.set("tab", tab);

    // Determine the path to navigate to
    const targetPath = basePath || pathname;

    // Update state optimistically for immediate UI feedback
    setActiveTab(tab);

    // Then update URL - parent's useEffect will handle validation. Without scroll: false the page
    // jumps to the top and the row the reader just tapped moves away.
    router.push(`${targetPath}?${params.toString()}`, { scroll: false });
  };

  // Phones: the tabs share the full width. md and up: they start at the content edge at their own
  // width, like the site header. The weight never changes, so selecting a tab moves nothing.
  return (
    <div className="scrollbar-hide overflow-x-auto border-b border-border bg-card">
      <div className={cn("flex", containerClassName)}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabChange(tab.id)}
              aria-current={isActive ? "true" : undefined}
              className={cn(
                "group flex h-11 flex-1 justify-center whitespace-nowrap px-1.5 text-[13px] font-semibold transition-colors -outline-offset-2 md:flex-none md:px-4 md:text-sm md:first:-ml-4",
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
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
