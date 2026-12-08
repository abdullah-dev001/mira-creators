import { ChartNoAxesColumn, CheckSquare, FileText, House, Library as LibraryIcon, Megaphone, MessageSquare, Sparkles, User } from "lucide-react";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const Home = () => (
  <PlaceholderPage title="Home" icon={House} message="Your overview will show here." />
);
export const Approvals = () => (
  <PlaceholderPage title="Approvals" icon={CheckSquare} message="Nothing to approve." />
);
export const Campaigns = () => (
  <PlaceholderPage title="Campaigns" icon={Megaphone} message="No campaigns yet." />
);
export const Reports = () => (
  <PlaceholderPage title="Reports" icon={ChartNoAxesColumn} message="No reports yet." />
);
export const Library = () => (
  <PlaceholderPage title="Content library" icon={LibraryIcon} message="No content yet." />
);
export const Invoices = () => (
  <PlaceholderPage title="Invoices" icon={FileText} message="No invoices yet." />
);
export const Services = () => (
  <PlaceholderPage title="Services" icon={Sparkles} message="Your services will show here." />
);
export const Messages = () => (
  <PlaceholderPage title="Messages" icon={MessageSquare} message="No messages yet." />
);
export const Profile = () => (
  <PlaceholderPage title="Profile" icon={User} message="Your profile will show here." />
);
