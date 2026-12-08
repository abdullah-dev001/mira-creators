import { ChartNoAxesColumn, CheckSquare, FileText, House, MessageSquare, User } from "lucide-react";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { BrandServices, ServicesPanel } from "@/features/services/components/BrandServices";
import {
  BrandProjectPage,
  BrandProjectsList,
  ContentLibrary,
} from "@/features/projects/components/BrandProjects";

export const Home = () => (
  <>
    {/* From 640px the top bar already shows the title. */}
    <h1 className="mb-4 text-h2 sm:sr-only">Home</h1>
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Card variant="surface">
        <EmptyState icon={House} title="Your overview will show here." />
      </Card>
      <ServicesPanel />
    </div>
  </>
);
export const Approvals = () => (
  <PlaceholderPage title="Approvals" icon={CheckSquare} message="Nothing to approve." />
);
export const Campaigns = BrandProjectsList;
export const CampaignDetail = BrandProjectPage;
export const Reports = () => (
  <PlaceholderPage title="Reports" icon={ChartNoAxesColumn} message="No reports yet." />
);
export const Library = ContentLibrary;
export const Invoices = () => (
  <PlaceholderPage title="Invoices" icon={FileText} message="No invoices yet." />
);
export const Services = () => (
  <>
    <h1 className="mb-4 text-h2 sm:sr-only">Services</h1>
    <Card variant="surface">
      <BrandServices />
    </Card>
  </>
);
export const Messages = () => (
  <PlaceholderPage title="Messages" icon={MessageSquare} message="No messages yet." />
);
export const Profile = () => (
  <PlaceholderPage title="Profile" icon={User} message="Your profile will show here." />
);
