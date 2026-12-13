import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { connectToDatabase } from "@/lib/server/mongodb";
import { DEFAULT_WEDDING_CONTENT } from "@/lib/wedding/default-content";
import { cleanStoredContent } from "@/lib/wedding/openings";
import { weddingPageContentSchema } from "@/lib/validations/wedding";
import { findHomeWedding } from "@/lib/server/home-wedding";
import {
  Cormorant_Garamond,
  Dancing_Script,
  Lora,
  Playfair_Display,
  Poppins,
  Geist,
  Geist_Mono,
  Great_Vibes,
  Montserrat,
} from "next/font/google";
import { toShareImageUrl } from "@/lib/server/app-url";
import { ToastProvider } from "@/components/ui/Toast";
import PwaRegister from "@/components/pwa/PwaRegister";
import { ConfirmProvider } from "@/components/ui/ConfirmDialog";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const cormorant = Cormorant_Garamond({
  variable: "--face-cormorant",
  weight: "variable",
  subsets: ["latin"],
});

const montserrat = Montserrat({
  variable: "--face-montserrat",
  weight: "variable",
  subsets: ["latin"],
});

const greatVibes = Great_Vibes({
  variable: "--face-great-vibes",
  weight: "400",
  subsets: ["latin"],
});

// Optional faces an admin can pick; they download only when a page uses them.
const playfair = Playfair_Display({ variable: "--face-playfair", subsets: ["latin"], preload: false });
const lora = Lora({ variable: "--face-lora", subsets: ["latin"], preload: false });
const poppins = Poppins({ variable: "--face-poppins", weight: ["300", "400", "500", "600"], subsets: ["latin"], preload: false });
const dancing = Dancing_Script({ variable: "--face-dancing", subsets: ["latin"], preload: false });

/** Colours the browser bar and the installed app's title bar. */
export const viewport: Viewport = { themeColor: "#302B22" };

export async function generateMetadata(): Promise<Metadata> {
  const fallback = DEFAULT_WEDDING_CONTENT.site;
  let site = fallback;

  try {
    await connectToDatabase();
    const wedding = await findHomeWedding();
    const content = wedding?.content == null
      ? DEFAULT_WEDDING_CONTENT
      : weddingPageContentSchema.parse(cleanStoredContent(wedding.content));
    site = content.site;
  } catch (error) {
    console.error("Generating public site metadata failed:", error);
  }
  const shareImage = toShareImageUrl(site.shareImageUrl);
  const openGraph: NonNullable<Metadata["openGraph"]> = {
    title: site.pageTitle,
    description: site.pageDescription,
    type: "website",
  };

  if (shareImage) openGraph.images = [shareImage];

  return {
    title: site.pageTitle,
    description: site.pageDescription,
    openGraph,
    applicationName: "Invitation Sites",
    appleWebApp: { capable: true, title: "Invitations", statusBarStyle: "default" },
    icons: { apple: "/icons/apple-touch-icon.png", icon: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }] },
  };
}

/** Every page is rendered per request so it can carry that request's script nonce (see proxy.ts). */
export default async function RootLayout({ children }: LayoutProps<"/">) {
  await connection();
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${cormorant.variable} ${montserrat.variable} ${greatVibes.variable} ${playfair.variable} ${lora.variable} ${poppins.variable} ${dancing.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <PwaRegister />
        <ToastProvider>
          <ConfirmProvider>{children}</ConfirmProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
