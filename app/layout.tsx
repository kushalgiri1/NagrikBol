import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { LanguageProvider } from "@/components/LanguageProvider";
import { RoleProvider } from "@/components/RoleProvider";

export const metadata: Metadata = {
  title: "NagrikBol — Your Voice. Your Complaint. Your Civic Rights.",
  description:
    "A multilingual, voice-first civic grievance platform. Report potholes, garbage, water leakage, drainage and streetlight issues in Marathi, Hindi or English.",
};

export const viewport: Viewport = {
  themeColor: "#f7f5ef",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-white"
        >
          Skip to content
        </a>
        <LanguageProvider>
          <RoleProvider>
            <SiteHeader />
            <main id="main">{children}</main>
            <SiteFooter />
          </RoleProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
