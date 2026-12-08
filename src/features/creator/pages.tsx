import { CheckSquare, CreditCard, House, IdCard, Mail, MessageSquare, User } from "lucide-react";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";

export const Home = () => (
  <PlaceholderPage title="My work" icon={House} message="Your current work will show here." />
);
export const Tasks = () => (
  <PlaceholderPage title="Tasks" icon={CheckSquare} message="No tasks yet." />
);
export const Invites = () => (
  <PlaceholderPage title="Invites" icon={Mail} message="No invites yet." />
);
export const Payments = () => (
  <PlaceholderPage title="Payments" icon={CreditCard} message="No payments yet." />
);
export const MediaKit = () => (
  <PlaceholderPage title="Media kit" icon={IdCard} message="Your media kit will show here." />
);
export const Profile = () => (
  <PlaceholderPage
    title="Profile & rates"
    icon={User}
    message="Your profile and rates will show here."
  />
);
export const Messages = () => (
  <PlaceholderPage title="Messages" icon={MessageSquare} message="No messages yet." />
);
