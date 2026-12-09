import WeddingProvider from "@/components/wedding/WeddingProvider";
import WeddingSections from "@/components/wedding/WeddingSections";

export default function Home() {
  return (
    <WeddingProvider>
      <WeddingSections />
    </WeddingProvider>
  );
}
