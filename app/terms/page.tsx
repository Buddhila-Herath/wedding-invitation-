import type { Metadata } from "next";
import LegalPage from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Terms of service | Invitation Sites" };

export default function TermsPage() {
  return <LegalPage
    title="Terms of service"
    intro="These terms apply when you use Invitation Sites. By creating an account you agree to them."
    sections={[
      { title: "Your account", points: ["Give true details and keep your password private.", "You are responsible for what is done through your account.", "Tell us if you think someone else is using it."] },
      { title: "Buying a design", points: [
        "You pay by bank transfer and upload the receipt. The price is shown before you pay.",
        "Your design is unlocked after we check and approve the payment. We may reject a receipt that is unclear, wrong or not received.",
        "Custom designs and websites are quoted first. You pay only if you accept the price.",
        "Refunds follow our refund policy.",
      ] },
      { title: "What you put on your site", text: ["Your text, photos and music stay yours. You let us store and show them to run your invitation. Add only content you have the right to use, including music."] },
      { title: "Not allowed", points: [
        "Unlawful, hateful, abusive or adult content.",
        "Pretending to be someone else, or misleading people for money.",
        "Sending invitations to people who should not receive them, or using the service to send advertising.",
        "Trying to break into, overload or copy the service or other people's data.",
      ] },
      { title: "Guests", text: ["You are responsible for having permission to add your guests' details and to message them."] },
      { title: "Availability", text: ["We work to keep the service running and your data safe, but we cannot promise it will never stop or lose data. Keep your own copy of anything important, such as your guest list."] },
      { title: "Closing accounts", text: ["You can delete your account from your dashboard. We may block an account that breaks these terms."] },
      { title: "Our responsibility", text: ["As far as the law allows, we are not responsible for indirect losses, and our total responsibility is limited to the amount you paid us."] },
      { title: "Changes", text: ["If these terms change, we update the date at the top. Using the service after that means you accept the new terms."] },
    ]}
  />;
}
