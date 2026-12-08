import {
  ChartNoAxesColumn,
  Folder,
  House,
  MessageSquare,
  Settings as SettingsIcon,
  Share2,
  Store,
  User,
  Users,
  Video,
  Wallet,
  Wrench,
} from "lucide-react";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const Home = () => (
  <PlaceholderPage title="Home" icon={House} message="Your overview will show here." />
);
export const Inbox = () => (
  <PlaceholderPage title="Inbox" icon={MessageSquare} message="No messages yet." />
);
export const Projects = () => (
  <PlaceholderPage title="Campaigns" icon={Folder} message="No projects yet." />
);
export const Brands = () => (
  <PlaceholderPage title="Brands & leads" icon={Store} message="No brands or leads yet." />
);
export const Creators = () => (
  <PlaceholderPage title="Creators" icon={Users} message="No creators yet." />
);
export const Social = () => (
  <PlaceholderPage title="Social media" icon={Share2} message="No social media projects yet." />
);
export const Ugc = () => (
  <PlaceholderPage title="UGC orders" icon={Video} message="No UGC orders yet." />
);
export const Tech = () => (
  <PlaceholderPage title="Tech projects" icon={Wrench} message="No tech projects yet." />
);
export const Reports = () => (
  <PlaceholderPage title="Reports" icon={ChartNoAxesColumn} message="No reports yet." />
);
export const Money = () => (
  <PlaceholderPage title="Invoices & payouts" icon={Wallet} message="No invoices or payouts yet." />
);
export const Settings = () => (
  <PlaceholderPage title="Settings" icon={SettingsIcon} message="Settings will show here." />
);
export const Profile = () => (
  <PlaceholderPage title="Profile" icon={User} message="Your profile will show here." />
);
