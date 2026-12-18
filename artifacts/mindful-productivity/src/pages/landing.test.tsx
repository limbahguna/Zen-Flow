import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LanguageProvider } from "@/context/LanguageContext";
import LandingPage from "./landing";
import { landingText } from "@/lib/landingCopy";
import {
  APP_STORE_URL,
  CONTACT_EMAIL,
  INSTAGRAM_URL,
  PLAY_STORE_URL,
  TIKTOK_URL,
} from "@/lib/publicLinks";

function renderLanding() {
  return render(
    <LanguageProvider>
      <LandingPage />
    </LanguageProvider>,
  );
}

describe("public landing page", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
    document.title = "KindEase";
    document.documentElement.removeAttribute("dir");
  });

  it("renders the landing page and sends every login CTA to /auth", () => {
    renderLanding();

    expect(screen.getByTestId("landing-page")).not.toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      landingText("en", "hero.title"),
    );

    const authHrefs = [
      "landing-nav-login",
      "landing-hero-cta",
      "landing-hero-login",
      "landing-close-cta",
      "landing-close-login",
      "landing-footer-open",
    ].map((id) =>
      (screen.getByTestId(id) as HTMLAnchorElement).getAttribute("href"),
    );

    expect(authHrefs.every((href) => href === "/auth")).toBe(true);
    const whoPhoto = document.querySelector(
      'img[src="/landing/practice-light.jpg"]',
    );
    expect(whoPhoto?.getAttribute("alt")).toBe(
      landingText("en", "who.photoAlt"),
    );
    expect(landingText("en", "who.photoAlt").toLowerCase()).toContain(
      "hillside",
    );
  });

  it("switches all four languages without leftover English on Arabic", async () => {
    const user = userEvent.setup();
    renderLanding();

    const selector = screen.getByTestId("landing-language-selector");
    await user.selectOptions(selector, "id");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      landingText("id", "hero.title"),
    );

    await user.selectOptions(selector, "ja");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      landingText("ja", "hero.title"),
    );

    await user.selectOptions(selector, "ar");
    const page = screen.getByTestId("landing-page");
    expect(page.getAttribute("dir")).toBe("rtl");
    expect(page.getAttribute("lang")).toBe("ar");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      landingText("ar", "hero.title"),
    );
    expect(screen.getByTestId("landing-nav-login").textContent).toBe(
      landingText("ar", "nav.login"),
    );
    expect(screen.getByTestId("landing-hero-cta").textContent).toBe(
      landingText("ar", "hero.cta"),
    );
    expect(screen.queryByText(landingText("en", "hero.title"))).toBeNull();
  });

  it("keeps login links on /auth after choosing Arabic", async () => {
    const user = userEvent.setup();
    renderLanding();
    await user.selectOptions(
      screen.getByTestId("landing-language-selector"),
      "ar",
    );
    expect(
      (screen.getByTestId("landing-nav-login") as HTMLAnchorElement).href,
    ).toContain("/auth");
    expect(
      screen
        .getByTestId("landing-download-app-store")
        .getAttribute("aria-label"),
    ).toBe(landingText("ar", "download.appStore"));
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: landingText("ar", "download.title"),
      }),
    ).not.toBeNull();
  });

  it("offers App Store and Google Play downloads without a street address", () => {
    renderLanding();

    for (const id of ["landing-hero-app-store", "landing-download-app-store"]) {
      const link = screen.getByTestId(id) as HTMLAnchorElement;
      expect(link.getAttribute("href")).toBe(APP_STORE_URL);
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toContain("noopener");
    }
    for (const id of [
      "landing-hero-google-play",
      "landing-download-google-play",
    ]) {
      const link = screen.getByTestId(id) as HTMLAnchorElement;
      expect(link.getAttribute("href")).toBe(PLAY_STORE_URL);
      expect(link.getAttribute("target")).toBe("_blank");
    }

    expect(screen.getByTestId("landing-download")).not.toBeNull();
    const exploreHrefs = [
      ...screen.getByTestId("landing-footer-explore").querySelectorAll("a"),
    ].map((anchor) => anchor.getAttribute("href"));
    expect(exploreHrefs).toEqual([
      "/",
      "#features",
      "#how",
      "#download",
      "/auth",
      "/crisis",
    ]);

    expect(
      (
        screen.getByRole("link", {
          name: landingText("en", "footer.privacy"),
        }) as HTMLAnchorElement
      ).getAttribute("href"),
    ).toBe("/privacy");
    expect(
      (
        screen.getByRole("link", {
          name: landingText("en", "footer.terms"),
        }) as HTMLAnchorElement
      ).getAttribute("href"),
    ).toBe("/terms");
    expect(
      (
        screen.getByRole("link", {
          name: landingText("en", "footer.account"),
        }) as HTMLAnchorElement
      ).getAttribute("href"),
    ).toBe("/delete-account");
    expect(
      (
        screen.getByTestId("landing-footer-crisis-feature") as HTMLAnchorElement
      ).getAttribute("href"),
    ).toBe("/crisis");

    expect(
      screen.getByTestId("landing-contact-email").getAttribute("href"),
    ).toBe(`mailto:${CONTACT_EMAIL}`);
    expect(screen.getByTestId("landing-instagram").getAttribute("href")).toBe(
      INSTAGRAM_URL,
    );
    expect(screen.getByTestId("landing-tiktok").getAttribute("href")).toBe(
      TIKTOK_URL,
    );

    const footerText = screen.getByTestId("landing-footer").textContent ?? "";
    expect(footerText).toContain(landingText("en", "footer.feature.focus"));
    expect(footerText).toContain(landingText("en", "footer.description"));
    expect(footerText).toContain(landingText("en", "footer.copyright"));
    expect(footerText).not.toMatch(/Jakarta|Wisma|Kav\.|Jl\./);
  });
});
