import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Axis Admin",
  description: "Operational console for Axis token management",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
