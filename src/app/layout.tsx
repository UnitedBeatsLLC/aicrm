import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "@/components/ThemeProvider";
import FetchBasePathShim from "@/components/FetchBasePathShim";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import { sessionTenantId } from "@/lib/auth/tenant";
import prisma from "@/lib/db/prisma";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const tenantId = await sessionTenantId();
  if (tenantId) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { appName: true },
    });
    const appName = tenant?.appName?.trim() || "AiCRM";
    return {
      title: `${appName} | Agentic Real Estate CRM`,
      description: "A multi-tenant, agentic CRM for real estate professionals powered by HyperNexus MCP routing.",
    };
  }
  return {
    title: "AiCRM | Agentic Real Estate CRM",
    description: "A multi-tenant, agentic CRM for real estate professionals powered by HyperNexus MCP routing.",
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <FetchBasePathShim />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
