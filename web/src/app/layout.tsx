import type { Metadata, Viewport } from "next";
import { Inter, Sora } from "next/font/google";
import "./globals.css";
import { SwRegister } from "@/components/SwRegister";

const sora = Sora({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap",
});
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "CareCompass — find a verified doctor, anywhere you are", template: "%s · CareCompass" },
  description: "Verified, language-matched doctors and clinics for travellers in India, with price bands before you go and a human coordinator until you're in front of a doctor.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "CareCompass", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b6e5c",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sora.variable} ${inter.variable}`}>
      <body>
        {children}
        <SwRegister />
      </body>
    </html>
  );
}
