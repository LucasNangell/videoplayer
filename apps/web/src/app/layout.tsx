import type { Metadata } from "next";
import "video.js/dist/video-js.css";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Player LAN com Marcadores",
  description: "Biblioteca de videos locais com player avancado e marcadores"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className="dark" suppressHydrationWarning>
      <body className="flex h-screen w-screen flex-col overflow-hidden">
        <ThemeProvider defaultTheme="dark" storageKey="video-player-theme">
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
