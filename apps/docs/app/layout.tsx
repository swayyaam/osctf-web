import { themeColorHex } from "@osctf/tokens";
import { THEME_INIT_SCRIPT } from "@osctf/ui";
import type { Metadata, Viewport } from "next";

import { PaletteProvider } from "@/components/palette/palette-provider";
import { mono, sans } from "@/lib/fonts";
import { project, siteUrl } from "@/lib/site";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${project.name} — ${project.tagline}`,
    template: `%s · ${project.name}`,
  },
  description: project.tagline,
  applicationName: project.name,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  // Computed from the same theme the page is painted with, so the browser chrome can
  // never disagree with the page behind it.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: themeColorHex.light },
    { media: "(prefers-color-scheme: dark)", color: themeColorHex.dark },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <html lang="en" suppressHydrationWarning className={`${sans.variable} ${mono.variable}`}>
      <head>
        {/*
          Resolves the theme before first paint. It must be synchronous and inline:
          anything deferred produces a flash of the wrong theme on every navigation.
        */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        {children}
        {/*
          Mounted once, at the root, so every page has the palette without any page
          knowing about it. The component itself is dynamically imported and loads
          nothing until the first ⌘K.
        */}
        <PaletteProvider />
      </body>
    </html>
  );
}
