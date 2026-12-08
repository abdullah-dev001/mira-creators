import { Link } from "react-router";
import { ButtonLink } from "@/components/ui/Button";
import { RESET_PASSWORD_WHATSAPP_URL } from "@/lib/constants";
import { AuthCard, authLinkClasses } from "../components/AuthCard";

/** Placeholder until the email reset flow (P16). */
export function Component() {
  return (
    <AuthCard
      title="Forgot password"
      intro="Message us on WhatsApp to reset your password."
      footer={
        <Link to="/login" className={authLinkClasses}>
          Back to log in
        </Link>
      }
    >
      <ButtonLink href={RESET_PASSWORD_WHATSAPP_URL} className="w-full">
        Message us on WhatsApp
      </ButtonLink>
    </AuthCard>
  );
}
