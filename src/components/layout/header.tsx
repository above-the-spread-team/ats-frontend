"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { NotificationBell } from "@/components/common/notification";
import LocaleSwitcher from "@/components/common/locale-switcher";
import ConfirmDialog from "@/components/common/popup";
import Image from "next/image";
import { Link, usePathname } from "@/i18n/navigation";
import { User, LogOut } from "lucide-react";
import { isNavItemActive, navItems } from "@/data/nav";
import { cn } from "@/lib/utils";
import UserIcon from "@/components/common/user-icon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCurrentUser, useLogout } from "@/services/fastapi/oauth";

/**
 * One row for every page: logo, sections (md and up — phones have the tab bar), controls.
 * `leading` goes before the logo (the discuss menu button on phones).
 */
export default function Header({ leading }: { leading?: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("header");
  const nt = useTranslations();

  // Use React Query to check authentication status
  const { data: user } = useCurrentUser();
  const authenticated = !!user;

  // Logout
  const logoutMutation = useLogout();
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync();
      // Wait a bit to ensure cache is cleared before redirect
      await new Promise((resolve) => setTimeout(resolve, 100));
      router.push("/login");
    } catch (error) {
      console.error("Logout error:", error);
      // Still redirect even if logout API call fails
      router.push("/login");
    }
  };

  const handleLogoutClick = () => {
    setShowLogoutDialog(true);
  };

  return (
    <div className="border-b border-border bg-white dark:bg-background">
      <div className="mx-auto flex h-12 max-w-6xl items-center gap-3 px-4 md:h-14 lg:gap-6">
      {leading}
      <Link
        href="/"
        aria-label={t("logoAlt")}
        className="flex flex-shrink-0 items-center gap-2.5 text-lg font-bold tracking-tight text-foreground"
      >
        <Image
          src="/images/logo.png"
          alt=""
          width={64}
          height={64}
          className="h-8 w-8"
        />
        <span className="hidden lg:inline">Above The Spread</span>
        <span className="lg:hidden">ATS</span>
      </Link>

      <nav aria-label={t("mainNav")} className="hidden h-full md:flex">
        {navItems.map((item) => {
          const isActive = isNavItemActive(item, pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex h-full items-center whitespace-nowrap px-2.5 text-sm transition-colors lg:px-3",
                isActive
                  ? "font-bold text-foreground shadow-[inset_0_-2px_0_hsl(var(--primary-font))]"
                  : "font-medium text-muted-foreground hover:text-foreground",
              )}
            >
              {nt(item.label)}
            </Link>
          );
        })}
      </nav>

      <div className="ml-auto flex items-center gap-1 md:gap-2">
        <LocaleSwitcher />
        <ThemeToggle />
        <NotificationBell authenticated={authenticated} />
        {authenticated ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="outline-none">
                <div className="h-8 w-8 cursor-pointer ring-2 ring-transparent hover:ring-primary-font/30 transition-all rounded-full">
                  <UserIcon
                    avatarUrl={user?.avatar_url}
                    name={user?.username || t("user")}
                    size="small"
                    variant="primary"
                    className="ring-2 !w-8 !h-8 ring-transparent hover:ring-primary-font/30 transition-all"
                  />
                </div>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem asChild>
                <Link href="/profile" className="cursor-pointer">
                  <User className="h-4 w-4" />
                  {t("profile")}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleLogoutClick}
                className="cursor-pointer text-destructive-foreground hover:text-destructive focus:text-destructive"
              >
                <LogOut className="h-4 w-4" />
                {t("signOut")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Link
            href="/login"
            className="ml-1 inline-flex h-9 items-center whitespace-nowrap rounded-full bg-primary-solid px-4 text-sm font-bold text-white transition-colors hover:bg-primary-solid/90"
          >
            {t("login")}
          </Link>
        )}
      </div>
      </div>

      {/* Logout Confirmation Dialog */}
      <ConfirmDialog
        open={showLogoutDialog}
        onOpenChange={setShowLogoutDialog}
        onConfirm={handleLogout}
        title={t("signOutTitle")}
        description={t("signOutDesc")}
        confirmText={t("signOutConfirm")}
        isPending={logoutMutation.isPending}
        variant="destructive"
      />
    </div>
  );
}
