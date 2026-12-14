import type { Metadata } from "next";
import LegalLinks from "@/components/legal/LegalLinks";
import TemplateGallery from "@/components/wedding/TemplateGallery";

export const metadata: Metadata = {
  title: "Browse invitation templates | Invitation Sites",
  description: "Invitation designs for weddings, birthdays, parties and more. Preview each one before choosing.",
};

export default function TemplatesPage() {
  return (
    <>
      <TemplateGallery />
      <LegalLinks className="bg-[#F7F4EE] px-4 py-6" />
    </>
  );
}
