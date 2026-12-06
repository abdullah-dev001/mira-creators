/**
 * Contact details for the public website.
 * TODO(founder): replace every placeholder below — open questions #4 (domain + email),
 * #12 (WhatsApp number) and #14 (Instagram handle) in docs/plan/open-questions.md.
 */

/** International format, digits only, no "+" (e.g. 923001234567). */
export const WHATSAPP_NUMBER = "923184840738"; // +92 318 4840738 (D-22)

export const CONTACT_EMAIL = "hello@miracreators.pk"; // TODO(founder): real email address

export const INSTAGRAM_URL = "https://www.instagram.com/"; // TODO(founder): Mira Instagram profile URL

export const SITE_URL = "https://miracreators.pk"; // TODO(founder): real domain

const BRAND_MESSAGE = `Hi Mira, I'd like to plan a campaign.

Brand name:
Product / collection:
Launch date:
Budget range:`;

const CREATOR_MESSAGE = `Hi Mira, I'd like to join as a creator.

Name:
City:
Instagram:
Followers:
Niche (lawn, skincare, makeup...):`;

function whatsappLink(text: string) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

export const BRAND_WHATSAPP_URL = whatsappLink(BRAND_MESSAGE);
export const CREATOR_WHATSAPP_URL = whatsappLink(CREATOR_MESSAGE);
export const GENERAL_WHATSAPP_URL = whatsappLink("Hi Mira, I have a question.");
export const MAILTO_URL = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Campaign enquiry")}`;

/** WhatsApp link with a prefilled message that names the service the visitor is looking at. */
export function serviceWhatsappUrl(serviceTitle: string) {
  return whatsappLink(`Hi Mira, I'm interested in ${serviceTitle}.

Brand name:
What I need:
Launch date or timeline:`);
}
