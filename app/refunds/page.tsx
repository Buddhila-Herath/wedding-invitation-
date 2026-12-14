import type { Metadata } from "next";
import LegalPage from "@/components/legal/LegalPage";

export const metadata: Metadata = { title: "Refund policy | Invitation Sites" };

export default function RefundsPage() {
  return <LegalPage
    title="Refund policy"
    intro="Designs are digital and are unlocked as soon as we approve your payment, so please preview a design before you pay."
    sections={[
      { title: "When you get a refund", points: [
        "You ask for it before we approve your payment.",
        "You paid twice for the same purchase, or paid more than the price. We return the extra amount.",
        "We receive your money but cannot give you the design or website you paid for.",
      ] },
      { title: "When there is no refund", text: ["After your payment is approved and the design is unlocked, we do not refund it, for example if you change your mind, your event is cancelled or moved, or you stop using the site."] },
      { title: "How to ask", text: ["Contact us with your account email, the amount, the date you paid and a copy of the receipt. We send approved refunds by bank transfer."] },
      { title: "Your rights", text: ["This policy does not take away any right the law gives you."] },
    ]}
  />;
}
