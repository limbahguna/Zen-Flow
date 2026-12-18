import { useEffect, useState } from "react";
import { Link } from "wouter";
import {
  Bot,
  Leaf,
  Moon,
  NotebookPen,
  Sparkles,
  Timer,
  Wind,
} from "lucide-react";
import { KindEaseMark } from "@/components/KindEaseMark";
import { StoreBadges } from "@/components/StoreBadges";
import { useLanguage } from "@/context/LanguageContext";
import { CONTACT_EMAIL, INSTAGRAM_URL, TIKTOK_URL } from "@/lib/publicLinks";
import type { LanguageCode } from "@/lib/translations";
import {
  LANDING_LANGUAGE_OPTIONS,
  getStoredLandingLanguage,
  isLandingLanguage,
  isLandingRtl,
  landingText,
  storeLandingLanguage,
  type LandingCopyKey,
  type LandingLanguage,
} from "@/lib/landingCopy";

function syncAppLanguage(
  lang: LandingLanguage,
  setLanguage: (code: LanguageCode) => void,
) {
  if (lang === "en" || lang === "id" || lang === "ja") {
    setLanguage(lang);
  }
}

function AuthLink({
  children,
  className,
  testId,
}: {
  children: React.ReactNode;
  className: string;
  testId: string;
}) {
  return (
    <Link href="/auth" className={className} data-testid={testId}>
      {children}
    </Link>
  );
}

const FEATURES: {
  key:
    | "mood"
    | "intentions"
    | "journal"
    | "practice"
    | "sleep"
    | "programs"
    | "companion";
  icon: typeof Leaf;
}[] = [
  { key: "mood", icon: Sparkles },
  { key: "intentions", icon: Leaf },
  { key: "journal", icon: NotebookPen },
  { key: "practice", icon: Wind },
  { key: "sleep", icon: Moon },
  { key: "programs", icon: Timer },
  { key: "companion", icon: Bot },
];

const linkClass =
  "rounded-lg px-2 py-1 text-sm text-[#C5D0BB] transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8D5B9]";

const primaryCtaClass =
  "inline-flex min-h-12 items-center justify-center rounded-full bg-[#D7E3C8] px-6 text-sm font-semibold tracking-wide text-[#1A1E1A] transition-colors hover:bg-[#E8EDE3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8D5B9]";

const secondaryCtaClass =
  "inline-flex min-h-12 items-center justify-center rounded-full border border-[#E8EDE3]/35 bg-transparent px-6 text-sm font-medium text-[#E8EDE3] transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8D5B9]";

const footerLinkClass =
  "inline-flex rounded-md text-sm text-[#C5D0BB] transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8D5B9]";

const footerHeadingClass =
  "font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D7E3C8]";

const EXPLORE_LINKS: { key: LandingCopyKey; href: string; testId?: string }[] =
  [
    { key: "footer.home", href: "/" },
    { key: "nav.features", href: "#features" },
    { key: "nav.how", href: "#how" },
    { key: "footer.download", href: "#download" },
    { key: "footer.open", href: "/auth", testId: "landing-footer-open" },
    { key: "footer.crisis", href: "/crisis" },
  ];

const FOOTER_FEATURES: {
  key: LandingCopyKey;
  href?: string;
  testId?: string;
}[] = [
  { key: "footer.feature.breathing" },
  { key: "footer.feature.focus" },
  { key: "footer.feature.mood" },
  { key: "footer.feature.journal" },
  { key: "footer.feature.companion" },
  {
    key: "footer.feature.crisis",
    href: "/crisis",
    testId: "landing-footer-crisis-feature",
  },
];

function SiteLink({
  href,
  className,
  testId,
  children,
}: {
  href: string;
  className: string;
  testId?: string;
  children: React.ReactNode;
}) {
  if (
    href.startsWith("#") ||
    href.startsWith("mailto:") ||
    href.startsWith("http")
  ) {
    const external = href.startsWith("http");
    return (
      <a
        href={href}
        className={className}
        data-testid={testId}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} data-testid={testId}>
      {children}
    </Link>
  );
}

function InstagramIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.77 1.52V6.76a4.85 4.85 0 0 1-1-.07z" />
    </svg>
  );
}

function storeBadgeCopy(t: (key: LandingCopyKey) => string) {
  return {
    appStoreLabel: t("download.appStore"),
    appStoreKicker: t("download.apple.kicker"),
    appStoreName: t("download.apple.name"),
    playLabel: t("download.googlePlay"),
    playKicker: t("download.google.kicker"),
    playName: t("download.google.name"),
  };
}

export default function LandingPage() {
  const { language: appLanguage, setLanguage } = useLanguage();
  const [lang, setLang] = useState<LandingLanguage>(() =>
    getStoredLandingLanguage(
      isLandingLanguage(appLanguage) ? appLanguage : "en",
    ),
  );

  const t = (key: LandingCopyKey) => landingText(lang, key);
  const rtl = isLandingRtl(lang);

  useEffect(() => {
    document.title = t("meta.title");
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", t("meta.description"));
    return () => {
      document.title = "KindEase";
    };
  }, [lang]);

  function onLanguageChange(next: string) {
    if (!isLandingLanguage(next)) return;
    setLang(next);
    storeLandingLanguage(next);
    syncAppLanguage(next, setLanguage);
  }

  return (
    <div
      className="min-h-screen bg-[#141814] text-[#E8EDE3]"
      dir={rtl ? "rtl" : "ltr"}
      lang={lang}
      data-testid="landing-page"
    >
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#D7E3C8] focus:px-3 focus:py-2 focus:text-[#1A1E1A]"
      >
        {t("nav.skip")}
      </a>

      <header className="safe-top absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 sm:flex-row sm:flex-wrap sm:items-center md:px-8">
          <a
            href="#landing-main"
            className="flex min-w-0 items-center gap-2.5 rounded-lg text-[#E8EDE3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8D5B9]"
          >
            <span className="hidden sm:inline-flex" aria-hidden="true">
              <KindEaseMark size={40} variant="tile" />
            </span>
            <span className="inline-flex sm:hidden" aria-hidden="true">
              <KindEaseMark size={36} variant="tile" />
            </span>
            <span className="truncate font-heading text-[20px] font-semibold leading-none sm:text-[22px]">
              KindEase
            </span>
          </a>

          <nav
            className="order-3 hidden w-full items-center gap-1 sm:order-none sm:flex sm:w-auto sm:flex-1 sm:justify-center"
            aria-label="KindEase"
          >
            <a href="#features" className={linkClass}>
              {t("nav.features")}
            </a>
            <a href="#how" className={linkClass}>
              {t("nav.how")}
            </a>
            <a href="#download" className={linkClass}>
              {t("nav.download")}
            </a>
          </nav>

          <div className="flex items-center justify-between gap-3 sm:ms-auto">
            <label className="sr-only" htmlFor="landing-language-selector">
              {t("nav.language")}
            </label>
            <select
              id="landing-language-selector"
              data-testid="landing-language-selector"
              value={lang}
              onChange={(event) => onLanguageChange(event.target.value)}
              className="h-10 w-[9.75rem] shrink-0 rounded-full border border-white/15 bg-[#1A1E1A]/70 px-3 text-sm text-[#E8EDE3] outline-none backdrop-blur-md focus-visible:ring-2 focus-visible:ring-[#C8D5B9]/50"
            >
              {LANDING_LANGUAGE_OPTIONS.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.label}
                </option>
              ))}
            </select>
            <AuthLink
              className={`${secondaryCtaClass} min-h-10 px-4 text-sm`}
              testId="landing-nav-login"
            >
              {t("nav.login")}
            </AuthLink>
          </div>
        </div>
      </header>

      <main id="landing-main">
        <section className="relative min-h-[34rem] overflow-hidden md:min-h-[42rem]">
          <img
            src="/landing/hero-forest.jpg"
            alt={t("hero.visualLabel")}
            width={1400}
            height={933}
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-[#141814]/55" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141814] via-[#141814]/45 to-[#141814]/20" />
          <div className="relative mx-auto flex min-h-[34rem] max-w-6xl flex-col justify-end px-4 pb-16 pt-28 md:min-h-[42rem] md:px-8 md:pb-24">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#D7E3C8]">
              {t("hero.eyebrow")}
            </p>
            <h1 className="mt-4 max-w-3xl text-balance font-heading text-4xl font-semibold leading-[1.2] text-white sm:text-5xl lg:text-6xl">
              {t("hero.title")}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#D5DDCE] sm:text-lg">
              {t("hero.lead")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <AuthLink className={primaryCtaClass} testId="landing-hero-cta">
                {t("hero.cta")}
              </AuthLink>
              <AuthLink
                className={secondaryCtaClass}
                testId="landing-hero-login"
              >
                {t("hero.secondary")}
              </AuthLink>
            </div>
            <p className="mt-6 text-sm text-[#D5DDCE]">{t("hero.stores")}</p>
            <StoreBadges
              idPrefix="landing-hero"
              className="mt-3"
              {...storeBadgeCopy(t)}
            />
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-20 md:grid-cols-[1.1fr_0.9fr] md:px-8">
          <div>
            <h2 className="font-heading text-3xl font-semibold leading-tight sm:text-4xl">
              {t("who.title")}
            </h2>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#B7C4AD]">
              {t("who.body")}
            </p>
          </div>
          <div className="overflow-hidden rounded-[2rem] shadow-[0_24px_80px_rgba(0,0,0,0.35)]">
            <img
              src="/landing/practice-light.jpg"
              alt={t("who.photoAlt")}
              width={900}
              height={1350}
              className="h-[22rem] w-full object-cover md:h-[28rem]"
            />
          </div>
        </section>

        <section
          id="features"
          className="border-y border-white/5 bg-[#101410] px-4 py-20 md:px-8"
        >
          <div className="mx-auto max-w-6xl">
            <h2 className="font-heading text-3xl font-semibold sm:text-4xl">
              {t("features.title")}
            </h2>
            <p className="mt-3 max-w-2xl text-[#B7C4AD]">
              {t("features.lead")}
            </p>
            <ul className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <li key={feature.key} className="max-w-sm">
                    <Icon
                      className="h-5 w-5 text-[#8FA680]"
                      aria-hidden="true"
                    />
                    <h3 className="mt-4 font-heading text-xl font-semibold">
                      {t(`features.${feature.key}.title`)}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#A3B197]">
                      {t(`features.${feature.key}.body`)}
                    </p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section id="how" className="mx-auto max-w-6xl px-4 py-20 md:px-8">
          <h2 className="font-heading text-3xl font-semibold sm:text-4xl">
            {t("how.title")}
          </h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-3">
            {(["1", "2", "3"] as const).map((step) => (
              <li key={step} className="relative">
                <p className="font-heading text-5xl font-semibold text-[#2D3A2E]">
                  {step}
                </p>
                <h3 className="mt-3 font-heading text-xl font-semibold">
                  {t(`how.${step}.title`)}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#A3B197]">
                  {t(`how.${step}.body`)}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section
          id="download"
          className="border-y border-white/5 bg-[#101410] px-4 py-20 md:px-8"
          data-testid="landing-download"
        >
          <div className="mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#D7E3C8]">
                {t("download.eyebrow")}
              </p>
              <h2 className="mt-4 font-heading text-3xl font-semibold leading-tight sm:text-4xl">
                {t("download.title")}
              </h2>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#B7C4AD]">
                {t("download.body")}
              </p>
            </div>
            <StoreBadges
              idPrefix="landing-download"
              className="lg:justify-end"
              {...storeBadgeCopy(t)}
            />
          </div>
        </section>

        <section className="px-4 pb-20 pt-20 md:px-8">
          <div className="mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-[#1E261E] px-6 py-16 text-center md:px-16">
            <h2 className="font-heading text-3xl font-semibold sm:text-4xl">
              {t("close.title")}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-[#B7C4AD]">
              {t("close.body")}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <AuthLink className={primaryCtaClass} testId="landing-close-cta">
                {t("close.cta")}
              </AuthLink>
              <AuthLink
                className={`${secondaryCtaClass} border-[#E8EDE3]/20`}
                testId="landing-close-login"
              >
                {t("hero.secondary")}
              </AuthLink>
            </div>
            <p className="mx-auto mt-10 max-w-2xl text-sm leading-relaxed text-[#7A8A72]">
              {t("disclaimer")}
            </p>
          </div>
        </section>
      </main>

      <footer
        className="border-t border-white/10 bg-[#101410] px-4 py-14 md:px-8"
        data-testid="landing-footer"
      >
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-[1.35fr_0.8fr_1.15fr_0.9fr] lg:gap-10">
            <div>
              <a
                href="#landing-main"
                className="inline-flex items-center gap-2.5 rounded-lg text-[#E8EDE3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8D5B9]"
              >
                <KindEaseMark size={40} variant="tile" />
                <span className="font-heading text-[22px] font-semibold leading-none">
                  KindEase
                </span>
              </a>
              <p className="mt-5 text-sm font-semibold text-[#E8EDE3]">
                {t("footer.tagline")}
              </p>
              <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#A3B197]">
                {t("footer.description")}
              </p>
            </div>

            <nav
              aria-label={t("footer.explore")}
              data-testid="landing-footer-explore"
            >
              <h2 className={footerHeadingClass}>{t("footer.explore")}</h2>
              <ul className="mt-4 space-y-2.5">
                {EXPLORE_LINKS.map((item) => (
                  <li key={item.key}>
                    <SiteLink
                      href={item.href}
                      className={footerLinkClass}
                      testId={item.testId}
                    >
                      {t(item.key)}
                    </SiteLink>
                  </li>
                ))}
              </ul>
            </nav>

            <div>
              <h2 className={footerHeadingClass}>
                {t("footer.featuresHeading")}
              </h2>
              <ul
                className="mt-4 space-y-2.5"
                data-testid="landing-footer-features"
              >
                {FOOTER_FEATURES.map((item) => (
                  <li
                    key={item.key}
                    className="text-sm leading-relaxed text-[#C5D0BB]"
                  >
                    {item.href ? (
                      <SiteLink
                        href={item.href}
                        className={footerLinkClass}
                        testId={item.testId}
                      >
                        {t(item.key)}
                      </SiteLink>
                    ) : (
                      t(item.key)
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className={footerHeadingClass}>{t("footer.contact")}</h2>
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className={`${footerLinkClass} mt-4`}
                data-testid="landing-contact-email"
                dir="ltr"
              >
                {CONTACT_EMAIL}
              </a>
              <div className="mt-4 flex gap-2">
                <a
                  href={INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("footer.instagram")}
                  data-testid="landing-instagram"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-[#E8EDE3] transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8D5B9]"
                >
                  <InstagramIcon />
                </a>
                <a
                  href={TIKTOK_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("footer.tiktok")}
                  data-testid="landing-tiktok"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/15 text-[#E8EDE3] transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8D5B9]"
                >
                  <TikTokIcon />
                </a>
              </div>
            </div>
          </div>

          <div className="mt-12 flex flex-col gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[#7A8A72]">{t("footer.copyright")}</p>
            <nav
              className="flex flex-wrap gap-x-5 gap-y-2"
              aria-label={t("footer.nav")}
            >
              <Link href="/privacy" className={footerLinkClass}>
                {t("footer.privacy")}
              </Link>
              <Link href="/terms" className={footerLinkClass}>
                {t("footer.terms")}
              </Link>
              <Link href="/delete-account" className={footerLinkClass}>
                {t("footer.account")}
              </Link>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
