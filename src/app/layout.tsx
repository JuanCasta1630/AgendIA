import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import FloatingAssistant from "./components/FloatingAssistant";
import SiteHeader from "./components/SiteHeader";
import "./global.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "AgendIA | Citas y turnos",
  description: "Agenda citas y solicita turnos desde AgendIA.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/agendia-icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/agendia-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#174e43",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className={`${inter.className} bg-slate-50 text-slate-900 antialiased`}>
        <a
          className="sr-only fixed left-4 top-4 z-[100] min-h-12 items-center rounded-lg bg-white px-4 py-3 font-bold text-[#172521] shadow-lg focus:not-sr-only focus:inline-flex"
          href="#main-content"
        >
          Saltar al contenido principal
        </a>
        <SiteHeader />
        <div id="main-content" tabIndex={-1} className="mx-auto min-h-screen max-w-6xl px-4 py-6 sm:py-8">
          {children}
        </div>
        <FloatingAssistant />
      </body>
    </html>
  );
}
