import { ChartNoAxesColumn, FileText, MessageSquare } from "lucide-react";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";
import { Card } from "@/components/ui/Card";
import { BrandHome } from "@/features/brand-portal/components/BrandHome";
import { TeamPage } from "@/features/brand-portal/components/TeamPage";
import { ApprovalsPage } from "@/features/campaigns/components/ApprovalsPage";
import { ProfilePage } from "@/features/profile/components/ProfilePage";
import { BrandServices } from "@/features/services/components/BrandServices";
import {
  BrandProjectPage,
  BrandProjectsList,
  ContentLibrary,
} from "@/features/projects/components/BrandProjects";

export const Home = BrandHome;
export const Approvals = ApprovalsPage;
export const Campaigns = BrandProjectsList;
export const CampaignDetail = BrandProjectPage;
// Reports (P11) and invoices (P12) are wired in their phases.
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
export const Team = TeamPage;
export const Messages = () => (
  <PlaceholderPage title="Messages" icon={MessageSquare} message="No messages yet." />
);
export const Profile = () => <ProfilePage />;
