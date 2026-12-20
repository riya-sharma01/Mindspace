import { LayoutGrid, Shuffle, Home, Library, Settings, type LucideIcon } from "lucide-react";

export type NavItem = { slug: string; href: string; label: string; icon: LucideIcon };

// Only what is needed to save, find and revisit. (Trash and Archived are reached from Saved.)
export const NAV: NavItem[] = [
  { slug: "home", href: "/", label: "Home", icon: Home },
  { slug: "library", href: "/library", label: "Saved", icon: Library },
  { slug: "boards", href: "/boards", label: "Boards", icon: LayoutGrid },
  { slug: "rediscover", href: "/rediscover", label: "Rediscover", icon: Shuffle },
  { slug: "settings", href: "/settings", label: "Settings", icon: Settings },
];
