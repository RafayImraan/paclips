import type { Metadata } from "next";
import { hasConfiguredContactEmail, siteConfig } from "@/content/site.config";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
export const metadata: Metadata = { title: "Data access and deletion", description: "How to request a copy or deletion of PACLIPS account data.", alternates: { canonical: "/data-deletion" } };
const hasMonitoredContactEmail = hasConfiguredContactEmail;
const sections: LegalSection[] = [
  { heading: "Send a request", paragraphs: [hasMonitoredContactEmail
    ? `Email ${siteConfig.contactEmail} from the address associated with your account. Say whether you want access, correction, export, or deletion, and include your account email. Do not send passwords or payment credentials.`
    : "Use the contact form on the PACLIPS Contact page from the address associated with your account. Say whether you want access, correction, export, or deletion, and include your account email. Do not send passwords or payment credentials."] },
  { heading: "What happens next", paragraphs: ["The team will verify that the request comes from the account holder, clarify its scope if needed, and respond through the supplied email. An administrator can anonymize account and sign-in details while retaining payout, transaction, campaign, and audit records needed for accounting, security, disputes, or legal obligations.", "Requests are reviewed manually; sending this email does not itself change or delete account data."] },
];
export default function DataDeletionPage() { return <LegalPage title="Your data, your request" description="Request access to, correction of, export of, or deletion of your PACLIPS account data." sections={sections} />; }

