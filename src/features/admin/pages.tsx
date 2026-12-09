import { House, Settings as SettingsIcon, Store, User } from "lucide-react";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { AdminTabsPage } from "@/features/leads/components/AdminTabsPage";
import { ApplicationsPanel } from "@/features/leads/components/ApplicationsPanel";
import { LeadsPanel } from "@/features/leads/components/LeadsPanel";
import { PendingAccountsPanel } from "@/features/accounts/components/PendingAccountsPanel";
import { BrandsPanel } from "@/features/brands/components/BrandsPanel";
import { CreatorsPanel } from "@/features/creators/components/CreatorsPanel";
import { MessagesPage } from "@/features/messages/components/MessagesPage";
import { BillingSettings, MoneyPage } from "@/features/money/components/MoneyPage";
import { AdminProjectPage } from "@/features/projects/components/AdminProjectPage";
import { AdminReportsPage } from "@/features/reports/components/ReportsTab";
import { ProjectsPanel } from "@/features/projects/components/ProjectsPanel";
import { SERVICE_KEYS, TECH_SERVICES } from "@/features/projects/format";

export const Home = () => (
  <PlaceholderPage title="Home" icon={House} message="Your overview will show here." />
);
export const Inbox = MessagesPage;
export const Projects = () => (
  <>
    <h1 className="mb-4 text-h2 sm:sr-only">Campaigns</h1>
    <ProjectsPanel services={SERVICE_KEYS} />
  </>
);
export const ProjectDetail = AdminProjectPage;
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
  <>
    <h1 className="mb-4 text-h2 sm:sr-only">Social media</h1>
    <ProjectsPanel services={["smm"]} newLabel="New SMM project" />
  </>
);
export const Ugc = () => (
  <>
    <h1 className="mb-4 text-h2 sm:sr-only">UGC orders</h1>
    <ProjectsPanel services={["ugc"]} newLabel="New UGC order" />
  </>
);
export const Tech = () => (
  <>
    <h1 className="mb-4 text-h2 sm:sr-only">Tech projects</h1>
    <ProjectsPanel services={TECH_SERVICES} newLabel="New tech project" />
  </>
);
export const Reports = AdminReportsPage;
export const Money = MoneyPage;
export const Settings = () => (
  <AdminTabsPage
    title="Settings"
    tabs={[
      { value: "accounts", label: "Pending accounts", content: <PendingAccountsPanel /> },
      { value: "billing", label: "Billing", content: <BillingSettings /> },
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
