import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const montserrat = localFont({
  variable: "--font-display",
  display: "swap",
  src: [
    { path: "../fonts/montserrat-arabic/Regular.ttf", weight: "400", style: "normal" },
    { path: "../fonts/montserrat-arabic/Medium.ttf", weight: "500", style: "normal" },
    { path: "../fonts/montserrat-arabic/SemiBold.ttf", weight: "600", style: "normal" },
    { path: "../fonts/montserrat-arabic/Bold.ttf", weight: "700", style: "normal" },
    { path: "../fonts/montserrat-arabic/ExtraBold.ttf", weight: "800", style: "normal" },
  ],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://prophecy-studio-sigma.vercel.app"),
  title: { default: "Prophecy Studio — 3D printed collectibles & decor", template: "%s · Prophecy Studio" },
  description: "Bold 3D printed figures, busts, decor and gifts — printed to order in Florida and shipped across the US.",
};

export const viewport: Viewport = { themeColor: [{ color: "#F7F5F1", media: "(prefers-color-scheme: light)" }, { color: "#050505", media: "(prefers-color-scheme: dark)" }] };

// Applies the saved admin theme before the first paint so there is no light→dark flash.
const temaInicial = `try{var t=localStorage.getItem("prophecy-theme");document.documentElement.dataset.theme=t==="dark"?"dark":"light"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning className={montserrat.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: temaInicial }} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
