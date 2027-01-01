import type { Metadata } from "next";
import localFont from "next/font/local";
import { RarestPreferencesProvider } from "@/components/RarestPreferencesProvider";
import { STAYS } from "@/data/stays";
import "./globals.css";

const display = localFont({
  src: [
    { path: "./fonts/cormorant-garamond.woff2", weight: "300 700" },
    { path: "./fonts/cormorant-garamond-italic.woff2", weight: "300 700", style: "italic" },
  ],
  variable: "--font-serif-loaded",
  adjustFontFallback: "Times New Roman",
});
const sans = localFont({
  src: "./fonts/plus-jakarta-sans.woff2",
  weight: "200 800",
  variable: "--font-sans-loaded",
});

const title = "StayKhas — India's Most Extraordinary Architectural Stays";
const description = `Explore ${STAYS.length} Indian stays through their architecture. Tour estates and suites in 3D, play as a traveler and compare seasonal rates.`;

export const metadata: Metadata = {
  metadataBase: new URL("https://staykhas.app"),
  title: { default: title, template: "%s | StayKhas" },
  description,
  alternates: { canonical: "/" },
  openGraph: {
    siteName: "StayKhas",
    title, description, url: "/",
    type: "website",
    images: ["/images/stays/taj-lake-palace/hero.webp"],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${sans.variable} antialiased`}>
      <body>
        <a href="#main" className="skip-link">Skip to content</a>
        <RarestPreferencesProvider initialDay={new Date().toISOString().slice(0, 10)}>
          {children}
        </RarestPreferencesProvider>
      </body>
    </html>
  );
}
