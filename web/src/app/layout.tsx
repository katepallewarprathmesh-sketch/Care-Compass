import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SwRegister } from "@/components/SwRegister";

export const metadata: Metadata = {
  title: { default: "CareCompass — find a verified doctor, anywhere you are", template: "%s · CareCompass" },
  description: "Verified, language-matched doctors and clinics for travellers in India, with price bands before you go and a human coordinator until you're in front of a doctor.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "CareCompass", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b6b5d",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <SwRegister />
      </body>
    </html>
  );
}
