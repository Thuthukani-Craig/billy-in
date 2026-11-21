import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Uroo | Business management and invoicing",
  applicationName: "Uroo",
  description: "Uroo helps small businesses manage their business details, customers, invoices, quotations, and payments in one workspace.",
  icons: {
    icon: "/uroo-logo.png",
    shortcut: "/uroo-logo.png",
  },
  openGraph: {
    type: "website",
    siteName: "Uroo",
    title: "Uroo | Business management and invoicing",
    description: "Build, Grow, Manage with Uroo. Keep your business details, customers, invoices, quotations, and payments together.",
    locale: "en_ZA",
  },
  twitter: {
    card: "summary",
    title: "Uroo | Business management and invoicing",
    description: "Build, Grow, Manage with Uroo.",
  },
};

export const viewport: Viewport = {
  themeColor: "#06132e",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
