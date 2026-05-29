import type { Metadata } from "next";
import "./globals.css";
import { AuthWrapper } from "@/components/auth/AuthWrapper";

export const metadata: Metadata = {
  title: "Cars24 AI Reel Generator",
  description: "AI reel generator for Cars24 car detail pages"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthWrapper>{children}</AuthWrapper>
      </body>
    </html>
  );
}
