import { FileText } from "lucide-react";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";
import { Card } from "@/components/ui/Card";
import { BrandHome } from "@/features/brand-portal/components/BrandHome";
import { TeamPage } from "@/features/brand-portal/components/TeamPage";
import { ApprovalsPage } from "@/features/campaigns/components/ApprovalsPage";
import { BrandReportPage, BrandReportsPage } from "@/features/reports/components/BrandReports";
import { MessagesPage } from "@/features/messages/components/MessagesPage";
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
export const Reports = BrandReportsPage;
export const ReportDetail = BrandReportPage;
// Invoices are wired in P12.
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
export const Messages = MessagesPage;
export const Profile = () => <ProfilePage />;
