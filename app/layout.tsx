import type { Metadata, Viewport } from "next";
import "./globals.css";

const description = "Plan a date in San Diego. Get three plans with real places and booking links, and your date can add their preferences.";
const ogImage = { url: "/og.png", width: 1200, height: 627, alt: "Plottie the dinosaur on a San Diego beach next to the Plotosaurus logo" };

export const metadata: Metadata = {
  metadataBase: new URL("https://plotosaur.us"),
  title: "Plotosaurus",
  description,
  icons: { icon: "/plottie.svg", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Plotosaurus", statusBarStyle: "default" },
  openGraph: { type: "website", siteName: "Plotosaurus", title: "Plotosaurus: plan a date in San Diego", description, url: "/", images: [ogImage] },
  twitter: { card: "summary_large_image", title: "Plotosaurus: plan a date in San Diego", description, images: [ogImage.url] },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#EAF4F2" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Unbounded:wght@500;600;700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
