import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AppShell } from "@/components/shell/AppShell";
import { carregarFilamentos, getConfig } from "@/lib/catalogo";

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
  title: { default: "Prophecy Studios", template: "%s · Prophecy Studios" },
  description: "Catálogo de impressões 3D, perfis de impressão e calculadora de preços da Prophecy Studios.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: [{ color: "#F7F5F1", media: "(prefers-color-scheme: light)" }, { color: "#050505", media: "(prefers-color-scheme: dark)" }] };

// Applies the saved theme before the first paint so there is no light→dark flash.
const temaInicial = `try{var t=localStorage.getItem("prophecy-theme");document.documentElement.dataset.theme=t==="dark"?"dark":"light"}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const config = getConfig();
  // Spool colours drawn on the printer thumbnail: the first four PLA rolls we have in stock.
  const amsCores = (await carregarFilamentos())
    .filter((f) => f.amsCompativel && (f.estoqueG ?? 1) > 0)
    .slice(0, 4)
    .map((f) => f.hex);
  return (
    <html lang="pt-BR" data-theme="light" suppressHydrationWarning className={montserrat.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: temaInicial }} />
      </head>
      <body className="antialiased">
        <AppShell printer={config.impressora.nome} amsCores={amsCores}>{children}</AppShell>
      </body>
    </html>
  );
}
