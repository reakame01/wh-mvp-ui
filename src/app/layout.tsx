import type { Metadata } from "next";
import { Instrument_Sans, Red_Hat_Mono, Wix_Madefor_Display } from "next/font/google";
import { Suspense, type ReactNode } from "react";
import { AppProviders } from "@/components/providers";
import { AppShell } from "@/components/shell/app-shell";
import "./globals.css";

const headline = Wix_Madefor_Display({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-wix",
});

const body = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-instrument",
});

const mono = Red_Hat_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-redhat",
});

export const metadata: Metadata = {
  title: "Northwind Storage Co.",
  description: "Internal warehouse management and stock ledger",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${headline.variable} ${body.variable} ${mono.variable} h-full`}
    >
      <body className="flex min-h-full flex-col">
        <AppProviders>
          <Suspense fallback={null}>
            <AppShell>{children}</AppShell>
          </Suspense>
        </AppProviders>
      </body>
    </html>
  );
}
