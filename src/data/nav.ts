import { FaCalendarAlt, FaHome, FaLightbulb } from "react-icons/fa";
import { IoBarChart, IoNewspaper, IoChatbubbles } from "react-icons/io5";

import { IconType } from "react-icons";

export interface NavItem {
  label: string;
  href: string;
  icon: IconType;
  /**
   * Further path prefixes that belong to this section (besides `href`). Without them the
   * bar showed no current section on pages such as /news on mobile or a team hub.
   */
  match?: string[];
}

/** Whether `pathname` (locale-less, from `usePathname`) lies in the item's section. */
export function isNavItemActive(item: NavItem, pathname: string | null): boolean {
  if (!pathname) return false;
  const own = item.href.split("?")[0];
  if (own === "/") return pathname === "/";
  return [own, ...(item.match ?? [])].some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export const navItems: NavItem[] = [
  {
    label: "nav.home",
    href: "/",
    icon: FaHome,
  },
  {
    label: "nav.games",
    href: "/games",
    icon: FaCalendarAlt,
  },
  {
    label: "nav.ourPicks",
    href: "/our-picks",
    icon: FaLightbulb,
  },

  {
    label: "nav.news",
    href: "/news",
    icon: IoNewspaper,
    // Team and league hubs are news listings
    match: ["/teams", "/leagues"],
  },
  {
    label: "nav.discuss",
    href: "/discuss",
    icon: IoChatbubbles,
  },
  {
    label: "nav.stats",
    href: "/stats",
    icon: IoBarChart,
  },
];

export const mobileNavItems: NavItem[] = [
  {
    label: "nav.home",
    href: "/",
    icon: FaHome,
  },
  {
    label: "nav.games",
    href: "/games",
    icon: FaCalendarAlt,
  },
  {
    label: "nav.articles",
    href: "/articles?tab=news",
    icon: IoNewspaper,
    // One mobile tab stands for everything editorial
    match: ["/news", "/our-picks", "/teams", "/leagues"],
  },
  {
    label: "nav.discuss",
    href: "/discuss",
    icon: IoChatbubbles,
  },
  {
    label: "nav.stats",
    href: "/stats",
    icon: IoBarChart,
  },
];
