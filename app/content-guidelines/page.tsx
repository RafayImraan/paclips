import type { Metadata } from "next";
import { LegalPage, type LegalSection } from "@/components/legal/LegalPage";
export const metadata: Metadata = { title: "Content guidelines", description: "Campaign content and creator conduct guidelines for PACLIPS.", alternates: { canonical: "/content-guidelines" } };
const sections: LegalSection[] = [
  { heading: "Use material you have permission to publish", paragraphs: ["Use only source material, music, footage, trademarks, likenesses, and other assets that the campaign brief authorizes and that you have the right to use. Do not remove ownership notices or imply an unapproved endorsement.", "Follow each platform's current rules and disclose sponsorships or other material connections where required. Do not buy views, use bots, coordinate artificial engagement, or misrepresent performance."] },
  { heading: "Keep it safe and respectful", paragraphs: ["Do not submit unlawful, deceptive, hateful, harassing, exploitative, or dangerous content. Respect privacy and do not expose personal information without permission. Avoid false claims about products, health, finance, or campaign results."] },
  { heading: "Review and reporting", paragraphs: ["Campaign-specific rules may be stricter than these general guidelines. The PACLIPS team may request edits, reject a submission, or escalate a concern for review. Report a safety, rights, or campaign concern through Contact.", "These are baseline guidelines. Campaign-specific rules and the review process may add requirements."] },
];
export default function ContentGuidelinesPage() { return <LegalPage title="Make good work travel" description="Baseline standards creators and brands should follow across PACLIPS campaigns." sections={sections} />; }
