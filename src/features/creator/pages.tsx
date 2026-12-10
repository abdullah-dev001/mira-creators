import { FeedPage, PostPage } from "@/features/announcements/components/UserPages";
import { InvitesPage } from "@/features/campaigns/components/InvitesPage";
import { MediaKitPage } from "@/features/media-kit/components/MediaKitPage";
import { MessagesPage } from "@/features/messages/components/MessagesPage";
import { RateCardView } from "@/features/creators/components/RateCard";
import { useMyPrivate } from "@/features/media-kit/api";
import { ProfilePage } from "@/features/profile/components/ProfilePage";
import { CreatorHome, PaymentsPage } from "@/features/tasks/components/CreatorHome";
import { TaskDetailPage, TasksPage } from "@/features/tasks/components/TasksPages";

export const Home = CreatorHome;
export const Tasks = TasksPage;
export const TaskDetail = TaskDetailPage;
export const Invites = InvitesPage;
export const Payments = PaymentsPage;
export const MediaKit = MediaKitPage;
function MyRates() {
  const priv = useMyPrivate();
  return <RateCardView rateCard={priv.data?.rate_card} />;
}
export const Profile = () => (
  <ProfilePage title="Profile & rates">
    <MyRates />
  </ProfilePage>
);
export const Messages = MessagesPage;
export const Announcements = FeedPage;
export const AnnouncementDetail = PostPage;
