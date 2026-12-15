import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { FirstLaunchLanguageGate } from "@/components/FirstLaunchLanguageGate";
import { LanguageProvider } from "@/components/LanguageProvider";
import { RoleProvider } from "@/components/RoleProvider";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NagrikBol — Voice of the Citizen · Report. Track. Verify. Escalate.",
  description:
    "A multilingual, voice-first civic complaint management and accountability platform. Report potholes, garbage, water leakage, drainage and streetlight issues in Marathi, Hindi or English.",
};

export const viewport: Viewport = {
  themeColor: "#f7f6f2",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`}>
      <body className="min-h-screen bg-cream text-ink antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-navy focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to content
        </a>
        <LanguageProvider>
          <RoleProvider>
            <FirstLaunchLanguageGate />
            <SiteHeader />
            <main id="main">{children}</main>
            <SiteFooter />
          </RoleProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
