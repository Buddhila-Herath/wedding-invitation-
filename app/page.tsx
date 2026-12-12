import WeddingProvider from "@/components/wedding/WeddingProvider";
import WeddingSections from "@/components/wedding/WeddingSections";
import TemplateGallery from "@/components/wedding/TemplateGallery";

export default function Home() {
  return (
    <WeddingProvider>
      {/* Couples visiting the site can start their own: a few templates with prices, preview and select, above the footer. */}
      <WeddingSections beforeFooter={<TemplateGallery limit={8} variant="section" />} />
    </WeddingProvider>
  );
}
