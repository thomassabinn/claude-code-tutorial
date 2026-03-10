import type { Metadata } from "next";
import { Oswald } from "next/font/google";
import "./globals.css";

const oswald = Oswald({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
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
      <body className={`${oswald.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
