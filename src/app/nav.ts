import {
  CheckSquare,
  CreditCard,
  FileText,
  Folder,
  House,
  IdCard,
  Library,
  Mail,
  Megaphone,
  MessageSquare,
  Newspaper,
  ChartNoAxesColumn,
  Settings,
  Share2,
  Sparkles,
  Store,
  User,
  Users,
  Video,
  Wallet,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/features/auth/redirect";

export type BadgeKey = "inbox" | "approvals" | "invites" | "messages" | "announcements";

export type NavItem = {
  label: string;
  /** Path under `/app/<role>`; "" is the home page. */
  path: string;
  icon: LucideIcon;
  badge?: BadgeKey;
  /** Shown in the phone tab bar, under this short label. */
  tab?: string;
  /** Listed under "Messages" as "Mira team" instead of in the main menu. */
  messages?: boolean;
};

export type RoleNav = {
  roleLabel: string;
  items: NavItem[];
  /** Heading of the "# project" list. Left out when the role has none. */
  channelsTitle?: string;
  /** Phone layout: a "More" tab, or a menu button (next to the bell) instead of the avatar. */
  moreTab?: boolean;
  menuButtonOnPhone?: boolean;
  /** Pages the phone avatar menu must offer because they have no tab. */
  phoneMenu?: string[];
};

/** The only place the menus are defined. Each role reads its own entry and nothing else. */
export const nav: Record<Role, RoleNav> = {
  admin: {
    roleLabel: "Admin",
    channelsTitle: "Active campaigns",
    moreTab: true,
    items: [
      { label: "Home", path: "", icon: House, tab: "Home" },
      { label: "Inbox", path: "inbox", icon: MessageSquare, badge: "inbox" },
      { label: "Announcements", path: "announcements", icon: Newspaper, badge: "announcements" },
      { label: "Campaigns", path: "projects", icon: Folder, tab: "Projects" },
      { label: "Brands & leads", path: "brands", icon: Store },
      { label: "Creators", path: "creators", icon: Users, tab: "Creators" },
      { label: "Social media", path: "social", icon: Share2 },
      { label: "UGC orders", path: "ugc", icon: Video },
      { label: "Tech projects", path: "tech", icon: Wrench },
      { label: "Reports", path: "reports", icon: ChartNoAxesColumn },
      { label: "Invoices & payouts", path: "money", icon: Wallet, tab: "Money" },
      { label: "Settings", path: "settings", icon: Settings },
    ],
  },
  brand: {
    roleLabel: "Brand",
    channelsTitle: "Your campaigns",
    menuButtonOnPhone: true,
    items: [
      { label: "Home", path: "", icon: House, tab: "Home" },
      {
        label: "Approvals",
        path: "approvals",
        icon: CheckSquare,
        badge: "approvals",
        tab: "Approvals",
      },
      { label: "Campaigns", path: "campaigns", icon: Megaphone },
      { label: "Reports", path: "reports", icon: ChartNoAxesColumn, tab: "Reports" },
      { label: "Content library", path: "library", icon: Library },
      { label: "Invoices", path: "invoices", icon: FileText, tab: "Invoices" },
      { label: "Services", path: "services", icon: Sparkles },
      { label: "Team", path: "team", icon: Users },
      { label: "Announcements", path: "announcements", icon: Newspaper, badge: "announcements" },
      {
        label: "Messages",
        path: "messages",
        icon: MessageSquare,
        badge: "messages",
        tab: "Messages",
        messages: true,
      },
    ],
  },
  creator: {
    roleLabel: "Creator",
    phoneMenu: ["announcements", "media-kit", "profile"],
    items: [
      { label: "My work", path: "", icon: House, tab: "Home" },
      { label: "Tasks", path: "tasks", icon: CheckSquare, tab: "Tasks" },
      { label: "Invites", path: "invites", icon: Mail, badge: "invites", tab: "Invites" },
      { label: "Payments", path: "payments", icon: CreditCard, tab: "Payments" },
      { label: "Media kit", path: "media-kit", icon: IdCard },
      { label: "Announcements", path: "announcements", icon: Newspaper, badge: "announcements" },
      { label: "Profile & rates", path: "profile", icon: User },
      {
        label: "Messages",
        path: "messages",
        icon: MessageSquare,
        badge: "messages",
        tab: "Messages",
        messages: true,
      },
    ],
  },
};

export const navHref = (role: Role, path: string) =>
  path ? `/app/${role}/${path}` : `/app/${role}`;

/** The role's messages page (admin calls it Inbox). */
export const messagesPath = (role: Role) => (role === "admin" ? "inbox" : "messages");

/** Top bar title for the current URL. */
export function pageTitle(role: Role, pathname: string) {
  const segment = pathname.split("/")[3] ?? "";
  const item = nav[role].items.find((i) => i.path === segment);
  if (item) return item.label;
  return segment === "profile" ? "Profile" : "Page not found";
}
