import "../index.css";
import type { Metadata } from "next";
import { ThemeProvider } from "next-themes";
import { Toaster } from "@/components/ui/sonner";
import Sidebar from "@/components/sidebar";
import { StoreSettingsProvider } from "@/store/store-settings";

export const metadata: Metadata = {
  title: "Cafe Station POS",
  description: "Point of Sale, order tracking, invoicing, and store management for your coffee shop.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning data-theme="light">
      <body className="min-h-dvh bg-base-100 text-base-content antialiased">
        <ThemeProvider
          attribute="data-theme"
          defaultTheme="light"
          enableSystem={false}
          forcedTheme="light"
        >
          <StoreSettingsProvider>
            <div className="min-h-dvh flex flex-col md:flex-row">
              <Sidebar />
              <main className="flex-1 min-w-0">{children}</main>
            </div>
            <Toaster richColors position="top-right" />
          </StoreSettingsProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
