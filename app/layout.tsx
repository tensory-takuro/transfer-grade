import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider } from "@/components/auth/auth-provider";
import { ClientOnly, HydrationBoundary } from "@/components/client-only";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "受入れ検査自動化システム",
  description: "AI-OCRとLLMを活用した受入れ検査プロセスの自動化システム",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" suppressHydrationWarning>
      <body
        className={`${inter.variable} font-sans antialiased text-sm leading-tight`}
        suppressHydrationWarning
      >
        <HydrationBoundary>
          <AuthProvider>
            <div className="min-h-screen bg-background">
              {children}
            </div>
            <ClientOnly>
              <Toaster />
            </ClientOnly>
          </AuthProvider>
        </HydrationBoundary>
      </body>
    </html>
  );
}
