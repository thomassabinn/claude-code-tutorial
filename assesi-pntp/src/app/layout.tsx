import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Assesi PNTP | Auditoria de Transparência Municipal",
  description:
    "Plataforma SaaS para auditoria automática de portais de transparência municipal brasileiros contra a matriz de critérios PNTP 2025 (Atricon).",
  keywords: ["transparência", "PNTP", "2025", "auditoria", "municípios", "Atricon", "Assesi"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className={`${inter.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
