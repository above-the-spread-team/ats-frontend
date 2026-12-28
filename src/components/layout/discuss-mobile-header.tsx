"use client";

import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { ThemeToggle } from "@/components/common/theme-toggle";
import { NotificationBell } from "@/components/common/notification";
import LocaleSwitcher from "@/components/common/locale-switcher";
import ConfirmDialog from "@/components/common/popup";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { User, LogOut, Menu } from "lucide-react";
import UserIcon from "@/components/common/user-icon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCurrentUser, useLogout } from "@/services/fastapi/oauth";
import { useSidebar } from "@/app/[locale]/(features)/discuss/_contexts/sidebar-context";

export default function Header() {
  const router = useRouter();
  const t = useTranslations("header");

  // Use React Query to check authentication status
  // If user data exists, user is authenticated (HttpOnly cookie is present)
  const { data: user } = useCurrentUser();
  const authenticated = !!user;

  // Use logout mutation hook from service
  const logoutMutation = useLogout();
  const [showLogoutDialog, setShowLogoutDialog] = useState(false);
  const { toggleSidebar } = useSidebar();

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
    <div className="flex justify-between  items-center px-4 md:px-6 h-12 md:h-14  bg-primary">
      {/* Hamburger menu */}
      <div className="flex items-center gap-4">
        <button onClick={toggleSidebar} className="outline-none">
          <Menu className="w-6 h-6 text-white" />
        </button>
        <Link
          href="/"
          className="cursor-pointer gap-2 flex flex-row justify-center items-center "
        >
          <Image
            src="/images/logo.png"
            alt={t("logoAlt")}
            width={600}
            height={600}
            className="w-8"
          />
          <Image
            src="/images/ats-full.png"
            alt={t("logoAlt")}
            width={600}
            height={600}
            className="w-48 max-h-8 mt-2 hidden md:block "
          />
          <Image
            src="/images/ats.png"
            alt={t("logoAlt")}
            width={600}
            height={600}
            className="w-14 max-h-8  mt-1 block md:hidden "
          />
        </Link>
      </div>

      <div className="flex items-center gap-1 md:gap-2">
        <LocaleSwitcher />
        <ThemeToggle />
        <NotificationBell authenticated={authenticated} />
        {authenticated ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="outline-none">
                <div className="h-8 w-8 cursor-pointer ring-2 ring-transparent hover:ring-white/20 transition-all rounded-full">
                  <UserIcon
                    avatarUrl={user?.avatar_url}
                    name={user?.username || t("user")}
                    size="small"
                    variant="primary"
                    className="ring-2 !w-8 !h-8 ring-transparent hover:ring-white/20 transition-all"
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
            className="ml-1 inline-flex h-9 items-center whitespace-nowrap rounded-full bg-white px-4 text-sm font-bold text-primary transition-colors hover:bg-white/90"
          >
            {t("login")}
          </Link>
        )}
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
