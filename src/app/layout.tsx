import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AgentSeal - protects AI agents that touch money",
  description: "Text can ask. Only trusted records decide who gets paid. Every action is proven on Solana.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
