import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chat with my Research - Alex Goldhoorn",
  description:
    "Ask questions about Alex Goldhoorn's PhD thesis, robotics papers and articles on LLMs and software, answered from the documents with source links.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2170CD",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-page-bg text-text-dark font-sans">{children}</body>
    </html>
  );
}
