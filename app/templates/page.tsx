import type { Metadata } from "next";
import TemplateGallery from "@/components/wedding/TemplateGallery";

export const metadata: Metadata = {
  title: "Invitation templates",
  description: "Invitation designs for weddings, birthdays, parties and more. Preview each one before choosing.",
};

export default function TemplatesPage() {
  return <TemplateGallery />;
}
