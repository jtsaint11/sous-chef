import type { Metadata } from "next";
import { Courgette, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import { SiteChrome } from "@/components/chrome";
import { appearanceBootScript } from "@/lib/appearance";
import { getCurrentUser } from "@/lib/auth";
import { getRail, getSuggested, listDemos, unreadCount } from "@/lib/data";
import { ENABLE_MESSAGES } from "@/lib/flags";
import { unreadMessages } from "@/lib/social";
import { getKitchen } from "@/lib/progress";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta" });
const newsreader = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-newsreader" });
const courgette = Courgette({ weight: "400", subsets: ["latin"], variable: "--font-courgette" });

export const metadata: Metadata = {
  metadataBase: new URL("https://passataapp.com"),
  title: { default: "passata", template: "%s · passata" },
  description: "A kitchen for what you cooked and how you cooked it.",
  applicationName: "passata",
  openGraph: {
    title: "passata",
    description: "A kitchen for what you cooked and how you cooked it.",
    url: "https://passataapp.com",
    siteName: "passata",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "passata",
    description: "A kitchen for what you cooked and how you cooked it.",
  },
  manifest: "/manifest.webmanifest?v=hat41",
  icons: {
    icon: [
      { url: "/favicon.ico?v=hat41" },
      { url: "/icon.svg?v=hat41", type: "image/svg+xml" },
      { url: "/icon-192.png?v=hat41", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png?v=hat41", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png?v=hat41", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport = {
  themeColor: "#FAF9F6",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} ${newsreader.variable} ${courgette.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: appearanceBootScript }} />
      </head>
      <body className="min-h-full antialiased">
        <Suspense fallback={<div className="h-14 border-b border-line bg-bg" />}>
          <Frame>{children}</Frame>
        </Suspense>
      </body>
    </html>
  );
}

async function Frame({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const [demos, unread, messages, kitchen, rail, suggested] = await Promise.all([
    listDemos(),
    user ? unreadCount(user.id) : Promise.resolve(0),
    user && ENABLE_MESSAGES ? unreadMessages(user.id) : Promise.resolve(0),
    user ? getKitchen(user.id) : Promise.resolve(null),
    getRail(user?.id ?? ""),
    getSuggested(user?.id ?? ""),
  ]);
  return (
    <SiteChrome user={user} demos={demos} unread={unread} messages={messages} kitchen={kitchen} rail={rail} suggested={suggested}>
      {children}
    </SiteChrome>
  );
}
