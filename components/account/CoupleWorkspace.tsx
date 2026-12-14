"use client";

import { useState } from "react";
import CoupleDashboard from "@/components/account/CoupleDashboard";
import CoupleWebsiteEditor from "@/components/account/CoupleWebsiteEditor";
import GuestInsights from "@/components/account/GuestInsights";
import CoupleGuests from "@/components/couple/CoupleGuests";
import { ACCOUNT_TOKEN } from "@/lib/couple-token";

const TABS = [["guests", "Guests & Invitations"], ["overview", "Overview"], ["website", "My Invitation Site"]] as const;

/** The account dashboard; once the payment is approved it shows the guest list and the website editor. */
export default function CoupleWorkspace() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("guests");
  return (
    <CoupleDashboard>
      {(_account, liveVersion) => (
        <section>
          <div className="mb-5 flex flex-wrap gap-2" role="tablist">
            {TABS.map(([key, label]) => (
              <button aria-selected={tab === key} className={`rounded-full border px-4 py-2 text-sm ${tab === key ? "border-[#302B22] bg-[#302B22] text-white" : "border-[#E6E0D4] bg-white"}`} key={key} onClick={() => setTab(key)} role="tab" type="button">{label}</button>
            ))}
          </div>
          {tab === "guests" && <CoupleGuests embedded liveVersion={liveVersion} token={ACCOUNT_TOKEN} />}
          {tab === "overview" && <GuestInsights liveVersion={liveVersion} />}
          {tab === "website" && <CoupleWebsiteEditor />}
        </section>
      )}
    </CoupleDashboard>
  );
}
