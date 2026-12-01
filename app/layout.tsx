import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { themeInitScript } from "@/components/theme";
import { SwRegister } from "@/components/sw-register";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Mindspace", template: "%s · Mindspace" },
  description: "Save with purpose. Organize with meaning. Use with intention. Keep with responsibility.",
  applicationName: "Mindspace",
  appleWebApp: { capable: true, title: "Mindspace", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/icon-192.png" },
};
export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#F7F8FA" }, { media: "(prefers-color-scheme: dark)", color: "#10131A" }],
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeInitScript }} /></head>
      <body>{children}<SwRegister /></body>
    </html>
  );
}
