import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { type DatabaseTier } from "@/lib/membership";
import { isAdminEmail } from "@/lib/admin";
import {
  loadLoggedInLayoutAccess,
  type OrgTrialHeaderSummary,
} from "@/lib/layout-access-server";
import LoggedInSiteHeader from "@/app/components/LoggedInSiteHeader";
import SiteShell from "@/app/SiteShell";
import AppSplashScreen from "@/components/AppSplashScreen";
import OrganizationJsonLd from "@/components/OrganizationJsonLd";
import PWAInstallHint from "@/components/PWAInstallHint";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import LegalAgreementGate from "@/components/LegalAgreementGate";
import OrgTeamReselectBanner from "@/app/components/OrgTeamReselectBanner";
import Under13ParentConsentGate from "@/components/Under13ParentConsentGate";
import { hasPublishedArticles } from "@/lib/articles-server";
import {
  PUBLIC_OG_IMAGE_ALT,
  PUBLIC_OG_IMAGE_HEIGHT,
  PUBLIC_OG_IMAGE_PATH,
  PUBLIC_OG_IMAGE_WIDTH,
  absolutePublicUrl,
  getCanonicalSiteOrigin,
  publicOgImageUrl,
} from "@/lib/public-seo";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteOrigin = getCanonicalSiteOrigin();
const defaultOgImage = publicOgImageUrl();
const defaultDescription =
  "Baseball and softball player development with Coach Broc. Daily training plans and swing feedback between lessons.";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  title: {
    default: "LCB Training",
    template: "%s | LCB Training",
  },
  description: defaultDescription,
  // Relative "./" resolves per-route against metadataBase (strips query strings).
  alternates: {
    canonical: "./",
  },
  openGraph: {
    title: "LCB Training",
    description: defaultDescription,
    url: siteOrigin,
    siteName: "LCB Training",
    type: "website",
    images: [
      {
        url: absolutePublicUrl(PUBLIC_OG_IMAGE_PATH),
        width: PUBLIC_OG_IMAGE_WIDTH,
        height: PUBLIC_OG_IMAGE_HEIGHT,
        alt: PUBLIC_OG_IMAGE_ALT,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "LCB Training",
    description: defaultDescription,
    images: [defaultOgImage],
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover" as const,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getServerSession(authOptions);
  const gaId = process.env.NEXT_PUBLIC_GA_ID;
  const userDisplayName = session?.user?.name?.trim() ?? "";

  let membershipTier: DatabaseTier = "FREE";
  let currentPlanLabel = "Free";
  let hasDrillLibraryAccess = false;
  let hasPlaybookAccess = false;
  let hasMemberDownloadsAccess = false;
  let hasProgramEnrollment = false;
  let hasCoachingAccess = false;
  let hasGoalCheckinAccess = false;
  let orgTrialHeader: OrgTrialHeaderSummary | null = null;
  if (session?.user?.id) {
    const layoutAccess = await loadLoggedInLayoutAccess(session.user.id);
    membershipTier = layoutAccess.membershipTier;
    currentPlanLabel = layoutAccess.currentPlanLabel;
    hasDrillLibraryAccess = layoutAccess.hasDrillLibraryAccess;
    hasPlaybookAccess = layoutAccess.hasPlaybookAccess;
    hasMemberDownloadsAccess = layoutAccess.hasMemberDownloadsAccess;
    hasProgramEnrollment = layoutAccess.hasProgramEnrollment;
    hasCoachingAccess = layoutAccess.hasCoachingAccess;
    hasGoalCheckinAccess = layoutAccess.hasGoalCheckinAccess;
    orgTrialHeader = layoutAccess.orgTrialHeader;
  }
  const hasAdminAccess = isAdminEmail(session?.user?.email);
  const showArticlesNav = await hasPublishedArticles();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <link rel="manifest" href="/manifest.json" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="LCB Training" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <meta name="theme-color" content="#0A1628" />
        <OrganizationJsonLd />
        {gaId ? (
          <>
            <script async src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} />
            <script
              dangerouslySetInnerHTML={{
                __html: `
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', '${gaId}');
`,
              }}
            />
          </>
        ) : null}
      </head>
      <body className="min-h-full flex flex-col bg-black text-zinc-100">
        {session?.user?.id ? <OrgTeamReselectBanner userId={session.user.id} /> : null}
        <AppSplashScreen />
        <SiteShell
          isLoggedIn={Boolean(session?.user)}
          membershipTier={membershipTier}
          currentPlanLabel={currentPlanLabel}
          hasDrillLibraryAccess={hasDrillLibraryAccess}
          hasPlaybookAccess={hasPlaybookAccess}
          hasMemberDownloadsAccess={hasMemberDownloadsAccess}
          hasProgramEnrollment={hasProgramEnrollment}
          orgTrialHeader={orgTrialHeader}
          userDisplayName={userDisplayName}
          userEmail={session?.user?.email}
          isAdmin={hasAdminAccess}
          showArticlesNav={showArticlesNav}
          header={
            session?.user ? (
              <LoggedInSiteHeader
                membershipTier={membershipTier}
                userDisplayName={userDisplayName}
                userEmail={session.user.email}
                isAdmin={hasAdminAccess}
                hasDrillLibraryAccess={hasDrillLibraryAccess}
                hasPlaybookAccess={hasPlaybookAccess}
                hasMemberDownloadsAccess={hasMemberDownloadsAccess}
                hasCoachingAccess={hasCoachingAccess}
                hasGoalCheckinAccess={hasGoalCheckinAccess}
                hasProgramEnrollment={hasProgramEnrollment}
                orgTrialHeader={orgTrialHeader}
              />
            ) : null
          }
          adminToggle={null}
          footer={
            <footer className="border-t border-[#18243a] py-6 text-center text-sm text-zinc-400">
              <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-2 px-4 sm:px-6 md:flex-row md:gap-4">
                <span>
                  &copy; {new Date().getFullYear()} LCB Training LLC. All rights reserved.
                </span>
                <span className="hidden text-zinc-600 md:inline">|</span>
                <div className="flex flex-wrap items-center justify-center gap-4">
                  <a
                    href="https://www.instagram.com/lcbtraining"
                    className="transition hover:text-[#98b144]"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Instagram
                  </a>
                  <a
                    href="https://www.tiktok.com/@cbroc05"
                    className="transition hover:text-[#98b144]"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    TikTok
                  </a>
                  {showArticlesNav ? (
                    <Link href="/articles" className="transition hover:text-[#98b144]">
                      Articles
                    </Link>
                  ) : null}
                  <Link href="/terms" className="transition hover:text-[#98b144]">
                    Terms of Service
                  </Link>
                  <Link href="/privacy" className="transition hover:text-[#98b144]">
                    Privacy Policy
                  </Link>
                  <Link href="/waiver" className="transition hover:text-[#98b144]">
                    Waiver
                  </Link>
                </div>
              </div>
            </footer>
          }
        >
          {children}
        </SiteShell>
        {session?.user ? <LegalAgreementGate /> : null}
        {session?.user ? <Under13ParentConsentGate /> : null}
        <PWAInstallHint />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
