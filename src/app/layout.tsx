import type { Metadata } from "next";
import { IBM_Plex_Sans, JetBrains_Mono } from "next/font/google";
import { SITE_CONFIG } from "@/config/site";
import { ConsoleProvider } from "@/components/providers/ConsoleProvider";
import { TopTelemetryBar } from "@/components/layout/TopTelemetryBar";
import { QuoteDrawer } from "@/components/layout/QuoteDrawer";
import { CommandConsole } from "@/components/layout/CommandConsole";
import { ConsoleToaster } from "@/components/layout/ConsoleToaster";
import { WebMcpBridge } from "@/components/layout/WebMcpBridge";
import { WinterSnowCanvas } from "@/components/seasonal/WinterSnowCanvas";
import { ScreenFireworksOverlay } from "@/components/seasonal/ScreenFireworksOverlay";
import { SecretConsoleListener } from "@/components/seasonal/SecretConsoleListener";
import { ConsoleChromeEnhancer } from "@/components/motion/ConsoleChromeEnhancer";
import { ClickPulseLayer } from "@/components/motion/ClickPulseLayer";
import { loadTelemetryServer } from "@/lib/telemetry";
import {
  getPublishedProjects,
  getPublishedServices,
  getSiteProfile,
} from "@/lib/portfolio-data";
import { getCanonicalBaseUrl, toAsciiName } from "@/lib/seo";
import "./globals.css";

export const dynamic = "force-dynamic";

const ibmPlex = IBM_Plex_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ibm-plex",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const profile = await getSiteProfile();
  const base = getCanonicalBaseUrl();
  const pageTitle = `${profile.fullName} — ${profile.roleTr} | ${SITE_CONFIG.brand}`;
  const asciiName = toAsciiName(profile.fullName);

  return {
    metadataBase: new URL(base),
    title: {
      default: pageTitle,
      template: `%s | ${profile.fullName} (${SITE_CONFIG.brand})`,
    },
    description: profile.taglineTr,
    keywords: [
      profile.fullName,
      asciiName,
      profile.githubUsername,
      SITE_CONFIG.brand,
      "Full-Stack Geliştirici",
      "AI Otomasyon",
      "Next.js",
      "TypeScript",
      "Python",
      "Docker",
      "Dokploy",
      "Raspberry Pi",
      "Self-Hosted",
      "3D Prototipleme",
      "Ankara",
    ],
    authors: [{ name: profile.fullName, url: base }],
    creator: profile.fullName,
    publisher: profile.fullName,
    alternates: {
      canonical: "/",
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    openGraph: {
      type: "profile",
      locale: "tr_TR",
      alternateLocale: ["en_US"],
      siteName: SITE_CONFIG.brand,
      title: pageTitle,
      description: profile.taglineTr,
      url: base,
    },
    twitter: {
      card: "summary_large_image",
      title: pageTitle,
      description: profile.taglineTr,
      creator: "@ilkay_alti",
    },
  };
}

const PREHYDRATE_THEME_SCRIPT = `
(function() {
  try {
    var t = localStorage.getItem('mf_theme');
    var s = localStorage.getItem('mf_signal');
    var e = localStorage.getItem('mf_edition');
    var sl = localStorage.getItem('mf_snow_level');
    if (t === 'dark' || t === 'light') document.documentElement.dataset.theme = t;
    if (s === 'orange' || s === 'green') document.documentElement.dataset.signal = s;
    if (e === 'standard' || e === 'newyear-2027') document.documentElement.dataset.edition = e;
    if (sl === 'light' || sl === 'medium' || sl === 'blizzard') document.documentElement.dataset.snowLevel = sl;
  } catch (err) {}
})();
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [profile, projects, services] = await Promise.all([
    getSiteProfile(),
    getPublishedProjects(),
    getPublishedServices(),
  ]);
  const telemetry = loadTelemetryServer();
  const defaultPkg =
    services.find((s) => s.highlighted)?.id ?? services[0]?.id ?? "pkg-ai-system";

  return (
    <html
      lang="tr"
      data-theme={SITE_CONFIG.defaultTheme}
      data-signal={SITE_CONFIG.defaultSignal}
      data-edition={profile.defaultEdition}
      className={`${ibmPlex.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREHYDRATE_THEME_SCRIPT }} />
      </head>
      <body className="antialiased">
        <ConsoleProvider
          initialEdition={profile.defaultEdition}
          projects={projects}
          defaultPackageId={defaultPkg}
        >
          <WinterSnowCanvas />
          <ScreenFireworksOverlay />
          <TopTelemetryBar />
          <main className="relative z-10 mx-auto w-full max-w-[1380px] px-3 pt-4 pb-16 sm:px-5 lg:px-6">
            {children}
          </main>
          <ConsoleChromeEnhancer />
          <ClickPulseLayer />
          <SecretConsoleListener />
          <CommandConsole projects={projects} contactEmail={profile.email} />
          <QuoteDrawer services={services} contactEmail={profile.email} />
          <ConsoleToaster />
          <WebMcpBridge
            telemetrySummary={telemetry.summary}
            projects={projects}
            services={services}
            profile={profile}
          />
        </ConsoleProvider>
      </body>
    </html>
  );
}
