import type { Metadata } from "next";
import "video.js/dist/video-js.css";
import { DemoBanner } from "@/components/demo-banner";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Player de Vídeo Corporativo — Demonstração",
  description: "Biblioteca de vídeos com player avançado, marcadores e organização por pastas (versão demonstrativa)"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <ThemeProvider defaultTheme="light" storageKey="video-player-theme-demo">
          <DemoBanner />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
