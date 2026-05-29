import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AIU CMS",
  description: "AI-powered content management system",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
