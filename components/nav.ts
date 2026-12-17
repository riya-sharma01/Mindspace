import { LayoutGrid, Shuffle, Home, Inbox, Library, FolderKanban, NotebookPen, Network, Sparkles, ListChecks, ClipboardCheck, HeartPulse, Archive, Trash2, Settings, type LucideIcon } from "lucide-react";

export type NavItem = { more?: boolean; hidden?: boolean; slug: string; href: string; label: string; icon: LucideIcon; phase: number; blurb: string; mobile?: boolean };

export const NAV: NavItem[] = [
  { slug: "home", href: "/", label: "Home", icon: Home, phase: 1, blurb: "", mobile: true },
  { slug: "boards", href: "/boards", label: "Boards", icon: LayoutGrid, phase: 1, blurb: "" },
  { slug: "rediscover", href: "/rediscover", label: "Rediscover", icon: Shuffle, phase: 1, blurb: "" },
  { slug: "inbox", more: true, href: "/inbox", label: "Inbox", icon: Inbox, phase: 2, blurb: "Everything you capture lands here first: files, links, snippets and notes, with your reason for saving it." },
  { slug: "library", more: true, href: "/library", label: "Saved", icon: Library, phase: 2, blurb: "All your resources in grid, list, table, timeline and category views, with filters and version history.", mobile: true },
  { slug: "projects", href: "/projects", label: "Projects", icon: FolderKanban, phase: 2, blurb: "Project spaces that hold documents, notes, tasks and related resources, without copying files.", mobile: true },
  { slug: "notes", more: true, href: "/notes", label: "Notes & Ideas", icon: NotebookPen, phase: 2, blurb: "A writing workspace with Markdown, backlinks and idea stages from raw idea to implemented." },
  { slug: "graph", hidden: true, href: "/graph", label: "Knowledge Graph", icon: Network, phase: 4, blurb: "See how your resources, notes and projects connect, and why a connection was suggested." },
  { slug: "assistant", hidden: true, href: "/assistant", label: "AI Assistant", icon: Sparkles, phase: 4, blurb: "Ask questions about what you saved. Answers cite your sources and never invent document contents." },
  { slug: "actions", hidden: true, href: "/actions", label: "Action Center", icon: ListChecks, phase: 6, blurb: "Turn notes, ideas and documents into tasks, plans and reminders." },
  { slug: "review", more: true, href: "/review", label: "Review", icon: ClipboardCheck, phase: 5, blurb: "", mobile: true },
  { slug: "health", more: true, href: "/health", label: "Health", icon: HeartPulse, phase: 5, blurb: "A transparent score with the real numbers behind it: duplicates, unreviewed items, broken links." },
  { slug: "archive", more: true, href: "/archive", label: "Archive", icon: Archive, phase: 5, blurb: "Inactive information, kept but out of the way, with cleanup tools that never delete automatically." },
  { slug: "trash", more: true, href: "/trash", label: "Trash", icon: Trash2, phase: 2, blurb: "Deleted items stay recoverable here. Permanent deletion always needs your explicit confirmation." },
  { slug: "settings", href: "/settings", label: "Settings", icon: Settings, phase: 1, blurb: "", mobile: true },
];
