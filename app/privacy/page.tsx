import type { Metadata } from "next";
import LegalPage from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Privacy policy | Invitation Sites" };

export default function PrivacyPage() {
  return <LegalPage
    title="Privacy policy"
    intro="Invitation Sites lets you make an invitation website and invite your guests. This page says what information we keep, why, and what you can do about it."
    sections={[
      { title: "What we keep", points: [
        "Your account: your name or names, email address, phone number if you give one, and your password in a scrambled form that we cannot read.",
        "Your invitation: the text, dates, venue, photos and music you add.",
        "Your guests: the names, email addresses and phone numbers you add, their replies, guest counts and messages.",
        "Payments: the amount, the design bought and the bank receipt you upload. We never ask for card numbers or banking passwords.",
        "Security records: sign-ins and important actions, with the IP address. These are deleted after 180 days.",
      ] },
      { title: "Why we keep it", text: ["To run your invitation website, send the invitations and messages you ask for, check your payment, keep accounts safe and fix faults. We do not sell your information or use it for advertising."] },
      { title: "Guest information", text: [
        "You decide which guests to add, so make sure you are allowed to share their details with us. We use them only for your event.",
        "Each guest has a private link. Anyone who has that link can open the invitation and reply for that guest, so ask guests not to share it.",
        "If you are a guest and want your details corrected or removed, ask the host who invited you, or contact us.",
      ] },
      { title: "Services that help us", text: ["These companies handle some information for us, only to provide their service. They may be in other countries."], points: [
        "Hosting and database providers, which run the website and store its data.",
        "Email and WhatsApp providers, which deliver invitations, codes and notices.",
        "An error reporting service (Sentry), which tells us when something breaks. We remove guest links, email addresses and phone numbers from those reports first.",
        "Map services (Google Maps and OpenStreetMap), which show the venue.",
        "Your browser's notification service, if you switch notifications on.",
      ] },
      { title: "Cookies and your device", text: ["We use cookies only to keep you signed in. Your browser may also remember settings such as sound on or off, and save pages so they open faster. We use no advertising or tracking cookies."] },
      { title: "How long we keep it", points: [
        "Your account, invitation and guest list stay until you delete your account.",
        "Receipts of rejected payments and files of closed requests are deleted after 180 days.",
        "Approved payments and their receipts are kept as business records, also after an account is deleted.",
      ] },
      { title: "Your choices", text: ["You can see and change your details in your dashboard, and delete your account there. You can also ask us for a copy or a correction of your information. An account cannot be deleted while a payment is still being checked."] },
      { title: "Changes", text: ["If this policy changes, we update the date at the top."] },
    ]}
  />;
}
