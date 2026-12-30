import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LiveStage",
  icons: {icon:"/brand/livestage.svg"},
  description: "A stage to compare computer-use agents on real-time interactive tasks.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning><body>{children}</body></html>;
}
