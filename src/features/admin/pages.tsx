import {
  ChartNoAxesColumn,
  Folder,
  House,
  MessageSquare,
  Settings as SettingsIcon,
  Share2,
  Store,
  User,
  Video,
  Wallet,
  Wrench,
} from "lucide-react";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { AdminTabsPage } from "@/features/leads/components/AdminTabsPage";
import { ApplicationsPanel } from "@/features/leads/components/ApplicationsPanel";
import { LeadsPanel } from "@/features/leads/components/LeadsPanel";
import { PendingAccountsPanel } from "@/features/accounts/components/PendingAccountsPanel";
import { BrandsPanel } from "@/features/brands/components/BrandsPanel";
import { CreatorsPanel } from "@/features/creators/components/CreatorsPanel";

export const Home = () => (
  <PlaceholderPage title="Home" icon={House} message="Your overview will show here." />
);
export const Inbox = () => (
  <PlaceholderPage title="Inbox" icon={MessageSquare} message="No messages yet." />
);
export const Projects = () => (
  <PlaceholderPage title="Campaigns" icon={Folder} message="No projects yet." />
);
const Placeholder = ({ icon, message }: { icon: typeof Store; message: string }) => (
  <Card variant="surface">
    <EmptyState icon={icon} title={message} />
  </Card>
);

export const Brands = () => (
  <AdminTabsPage
    title="Brands & leads"
    tabs={[
      { value: "leads", label: "Leads", content: <LeadsPanel /> },
      { value: "brands", label: "Brands", content: <BrandsPanel /> },
    ]}
  />
);
export const Creators = () => (
  <AdminTabsPage
    title="Creators"
    tabs={[
      { value: "applications", label: "Applications", content: <ApplicationsPanel /> },
      { value: "creators", label: "Creators", content: <CreatorsPanel /> },
    ]}
  />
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
  <AdminTabsPage
    title="Settings"
    tabs={[
      { value: "accounts", label: "Pending accounts", content: <PendingAccountsPanel /> },
      {
        value: "general",
        label: "General",
        content: <Placeholder icon={SettingsIcon} message="Settings will show here." />,
      },
    ]}
  />
);
export const Profile = () => (
  <PlaceholderPage title="Profile" icon={User} message="Your profile will show here." />
);
