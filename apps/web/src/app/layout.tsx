import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cars24 AI Reel Generator",
  description: "AI reel generator for Cars24 car detail pages"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
