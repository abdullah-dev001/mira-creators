import { InvitesPage } from "@/features/campaigns/components/InvitesPage";
import { MediaKitPage } from "@/features/media-kit/components/MediaKitPage";
import { MessagesPage } from "@/features/messages/components/MessagesPage";
import { ProfilePage } from "@/features/profile/components/ProfilePage";
import { CreatorHome, PaymentsPage } from "@/features/tasks/components/CreatorHome";
import { TaskDetailPage, TasksPage } from "@/features/tasks/components/TasksPages";

export const Home = CreatorHome;
export const Tasks = TasksPage;
export const TaskDetail = TaskDetailPage;
export const Invites = InvitesPage;
export const Payments = PaymentsPage;
export const MediaKit = MediaKitPage;
export const Profile = () => <ProfilePage title="Profile & rates" />;
export const Messages = MessagesPage;
