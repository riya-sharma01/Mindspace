import type { Metadata, Viewport } from "next";
import { DM_Sans, Caveat, Fraunces } from "next/font/google";
import "./globals.css";
import { themeInitScript } from "@/components/theme";
import { SwRegister } from "@/components/sw-register";

const dm = DM_Sans({ subsets: ["latin"], variable: "--font-dm", display: "swap" });
const caveat = Caveat({ subsets: ["latin"], variable: "--font-caveat", weight: ["500", "700"], display: "swap" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", style: ["normal", "italic"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "Mindspace", template: "%s · Mindspace" },
  description: "Save with purpose. Organize with meaning. Use with intention. Keep with responsibility.",
  applicationName: "Mindspace",
  appleWebApp: { capable: true, title: "Mindspace", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
};
export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F4ECDD" }, { media: "(prefers-color-scheme: dark)", color: "#1C1812" }],
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${dm.variable} ${caveat.variable} ${fraunces.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeInitScript }} /></head>
      <body>{children}<SwRegister /></body>
    </html>
  );
}
