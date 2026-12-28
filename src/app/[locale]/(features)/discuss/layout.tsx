"use client";

import { useRef, useEffect, useLayoutEffect, useState } from "react";
import { usePathname } from "@/i18n/navigation";
import Sidebar from "./_components/sidebar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ScrollProvider, useScroll } from "./_contexts/scroll-context";
import { useSidebar } from "./_contexts/sidebar-context";
import { cn, shouldShowDiscussRightSidebar } from "@/lib/utils";
import { useMobile } from "@/hooks/use-mobile";
import RightSidebar from "./_components/right-sidebar";
import BackToDiscussion from "@/components/common/back-to-discussion";

function DiscussLayoutContent({ children }: { children: React.ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { setScrollElement, scrollToTop } = useScroll();
  const { isOpen, closeSidebar } = useSidebar();
  const isMobile = useMobile();
  const pathname = usePathname();

  const [showRightSidebar, setShowRightSidebar] = useState(false);

  useLayoutEffect(() => {
    const update = () =>
      setShowRightSidebar(shouldShowDiscussRightSidebar(window.innerWidth));
    update();
    let timeoutId: ReturnType<typeof setTimeout>;
    const onResize = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(update, 100);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      clearTimeout(timeoutId);
    };
  }, []);

  const showBackToDiscuss =
    typeof pathname === "string" && pathname.startsWith("/discuss/");

  // Close sidebar when switching to desktop
  useEffect(() => {
    if (!isMobile && isOpen) {
      closeSidebar();
    }
  }, [isMobile, isOpen, closeSidebar]);

  useLayoutEffect(() => {
    let attempts = 0;
    let rafId: number | null = null;

    const findViewport = () => {
      if (containerRef.current) {
        // Find the viewport element inside the ScrollArea
        const viewport = containerRef.current.querySelector(
          "[data-radix-scroll-area-viewport]",
        ) as HTMLElement | null;
        if (viewport) {
          setScrollElement(viewport);
          return true;
        }
      }
      return false;
    };

    const loop = () => {
      attempts += 1;
      if (findViewport() || attempts > 30) {
        if (attempts > 30) {
          // Log once to help debugging if viewport never appears
          // (should be rare; increases robustness on slow devices)
          console.warn("Discuss layout: failed to find ScrollArea viewport");
        }
        return;
      }
      rafId = requestAnimationFrame(loop);
    };

    // Try immediately then start RAF loop
    if (!findViewport()) loop();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [setScrollElement]);

  // Scroll to top on pathname change (navigate between pages)
  useEffect(() => {
    // small delay to allow ScrollArea viewport detection to run
    const id = setTimeout(() => {
      try {
        scrollToTop();
      } catch {
        // ignore if scroll context not ready
      }
    }, 50);
    return () => clearTimeout(id);
  }, [scrollToTop, pathname]);

  return (
    <>
      <div className="flex flex-row flex-1 min-h-0 overflow-hidden">
        {/* Desktop Sidebar - always visible */}
        {!isMobile && (
          <div className="w-60 md:w-64 xl:w-72 h-full flex-shrink-0">
            <ScrollArea className="h-full">
              <Sidebar />
            </ScrollArea>
          </div>
        )}
        {/* Main content */}
        <div className="flex-1  min-h-0 flex flex-col min-w-0">
          {/* One tree for every width. Separate mobile and desktop copies remounted the page
              when a phone was rotated, and whatever was being typed was gone. */}
          <div ref={containerRef} className="h-full w-full">
            <ScrollArea className="h-full md:px-2">
              <div className="px-2 pb-40 pt-2 md:pb-10 md:pt-4">
                {showBackToDiscuss && <BackToDiscussion className="mb-2" />}
                {children}
              </div>
            </ScrollArea>
          </div>
        </div>
        {/* Right sidebar: desktop only, hidden below 960px */}
        {!isMobile && showRightSidebar && <RightSidebar />}
      </div>

      {/* Mobile Sidebar Overlay */}
      {isMobile && (
        <>
          {/* Backdrop */}
          <div
            className={cn(
              "fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300",
              isOpen ? "opacity-100" : "opacity-0 pointer-events-none",
            )}
            onClick={closeSidebar}
          />
          {/* Sidebar Panel - slides in from left */}
          <div
            className={cn(
              "fixed top-0 left-0 h-full  bg-card  z-50 transform transition-transform duration-300 ease-in-out",
              isOpen ? "translate-x-0" : "-translate-x-full",
            )}
          >
            <ScrollArea className="h-[calc(100vh-20px)]  w-60 md:w-64 xl:w-72">
              <Sidebar />
            </ScrollArea>
          </div>
        </>
      )}
    </>
  );
}

export default function DiscussLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ScrollProvider>
      <DiscussLayoutContent>{children}</DiscussLayoutContent>
    </ScrollProvider>
  );
}
