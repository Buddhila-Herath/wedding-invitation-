import type { Metadata } from "next";
import TemplateGallery from "@/components/wedding/TemplateGallery";

export const metadata: Metadata = {
  title: "Wedding invitation templates",
  description: "Browse invitation designs and preview each one before choosing.",
};

export default function TemplatesPage() {
  return <TemplateGallery />;
}
