import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Apostle Paul — Worship & Scripture Presenter",
  description:
    "Offline-first browser presentation app for projecting scriptures, hymns, worship lyrics, Word/PowerPoint decks, stage monitors, and livestream lower-thirds.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="bg-slate-50 text-slate-900 dark:bg-neutral-950 dark:text-neutral-100 font-sans antialiased selection:bg-blue-500/20 selection:text-blue-900 dark:selection:bg-blue-500/30 dark:selection:text-white transition-colors">
        {children}
      </body>
    </html>
  );
}
