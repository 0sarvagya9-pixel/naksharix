"use client";

import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import Link from "next/link";
import { createPortal, flushSync } from "react-dom";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Menu, X, ShoppingCart, UserRound, Search, Heart } from "lucide-react";
import { AuthProfileMenu } from "@/components/auth-profile-menu";
import { BrandLogo } from "@/components/brand-logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { useLanguage } from "@/components/language-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { publishedDestinationForLocale } from "@/lib/seo-localization";
import { cn } from "@/lib/utils";
import styles from "@/components/navigation-accessibility.module.css";

const navLinks = [
  { label: "Home", href: "/", active: ["/"] },
  { label: "Kundli", href: "/kundli", active: ["/kundli", "/free-kundli"] },
  { label: "Horoscope", href: "/daily-horoscope", active: ["/horoscope", "/daily-horoscope", "/weekly-horoscope", "/monthly-horoscope", "/yearly-horoscope"] },
  { label: "Panchang", href: "/panchang", active: ["/panchang"] },
  { label: "Puja", href: "/pujas", active: ["/pujas", "/puja-enquiry", "/puja-calendar"] },
  { label: "Reports", href: "/reports", active: ["/reports"] },
  { label: "Shop", href: "/shop", active: ["/shop"] },
  { label: "Consultation", href: "/consultation", active: ["/consultation", "/astrologers"] }
] as const;

const exploreLinks = [
  { label: "About Us", href: "/about" },
  { label: "Contact", href: "/contact" },
  { label: "FAQ", href: "/faq" },
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms & Conditions", href: "/terms-and-conditions" },
  { label: "Refund Policy", href: "/refund-policy" },
  { label: "Disclaimer", href: "/disclaimer" }
] as const;

const toolsLinks = [
  { label: "Check consultation availability", href: "/consultation" },
  { label: "Premium Reports", href: "/reports" },
  { label: "Free Calculators", href: "/free-calculators" },
  { label: "Saved Reports", href: "/saved-reports" },
  { label: "Yearly Horoscope", href: "/yearly-horoscope" },
  { label: "Daily Horoscope", href: "/horoscope" }
] as const;

const serviceLinks = [
  { label: "AI Astrologer", href: "/ai-astrologer" },
  { label: "Spiritual Catalogue", href: "/shop" },
  { label: "Send a written question", href: "/ask-astrologer" },
  { label: "All Puja Types", href: "/pujas" },
  { label: "Puja & Traditions", href: "/puja-enquiry" },
  { label: "Two-Year Puja Calendar", href: "/puja-calendar" },
  { label: "Learning Library", href: "/learn" }
] as const;

const moreLinks = [...exploreLinks, ...toolsLinks, ...serviceLinks];

const zodiacSigns = [
  { label: "Aries", href: "/horoscope/aries" },
  { label: "Taurus", href: "/horoscope/taurus" },
  { label: "Gemini", href: "/horoscope/gemini" },
  { label: "Cancer", href: "/horoscope/cancer" },
  { label: "Leo", href: "/horoscope/leo" },
  { label: "Virgo", href: "/horoscope/virgo" },
  { label: "Libra", href: "/horoscope/libra" },
  { label: "Scorpio", href: "/horoscope/scorpio" },
  { label: "Sagittarius", href: "/horoscope/sagittarius" },
  { label: "Capricorn", href: "/horoscope/capricorn" },
  { label: "Aquarius", href: "/horoscope/aquarius" },
  { label: "Pisces", href: "/horoscope/pisces" }
] as const;

const horoscopeOptions = [
  { label: "Daily Horoscope", href: "/daily-horoscope" },
  { label: "Weekly Horoscope", href: "/weekly-horoscope" },
  { label: "Weekly Love Horoscope", href: "/weekly-love-horoscope" },
  { label: "Yearly Horoscope", href: "/yearly-horoscope" }
] as const;

const dropdownStyle = {
  background: "#12243a",
  border: "1px solid #94744b",
  boxShadow: "0 18px 45px rgba(12,23,38,.26)"
};

function hindiNavigationHref(path: string) {
  switch (path) {
    case "/kundli":
      return publishedDestinationForLocale("/free-kundli", "hi") ?? path;
    case "/daily-horoscope":
    case "/horoscope":
      // The Hindi horoscope guide has its own canonical, separate from the English forecast.
      return "/hi/aaj-ka-rashifal";
    default:
      return publishedDestinationForLocale(path, "hi") ?? path;
  }
}

const primaryNavigationKeys: Record<string, string> = {
  Home: "navHome", Reports: "navReports", Consultation: "consult",
  Shop: "navShop", Kundli: "navKundli", Horoscope: "horoscope",
  Panchang: "navPanchang", More: "navMore"
};

const hindiSecondaryNavigation: Record<string, string> = {
  "Check consultation availability": "परामर्श का समय देखें", "Send a written question": "लिखित प्रश्न भेजें",
  "Premium Reports": "प्रीमियम रिपोर्ट", "Free Calculators": "मुफ़्त कैलकुलेटर", "Saved Reports": "सेव की गई रिपोर्ट",
  "Yearly Horoscope": "वार्षिक राशिफल", "Weekly Horoscope": "साप्ताहिक राशिफल", "Weekly Love Horoscope": "साप्ताहिक प्रेम राशिफल",
  Contact: "संपर्क", FAQ: "सामान्य प्रश्न", "Privacy Policy": "गोपनीयता नीति", "Terms & Conditions": "नियम और शर्तें",
  "Refund Policy": "वापसी नीति", Disclaimer: "अस्वीकरण", "AI Astrologer": "AI ज्योतिषी", "Spiritual Catalogue": "आध्यात्मिक उत्पाद",
  "All Puja Types": "सभी पूजाएँ", "Puja & Traditions": "पूजा और परंपराएँ", "Two-Year Puja Calendar": "दो साल का पूजा कैलेंडर",
  "Learning Library": "ज्योतिष सीखें", Explore: "जानकारी", Tools: "टूल्स", Services: "सेवाएँ", Horoscopes: "राशिफल",
  "Zodiac Signs": "राशियाँ", Aries: "मेष", Taurus: "वृषभ", Gemini: "मिथुन", Cancer: "कर्क",
  Leo: "सिंह", Virgo: "कन्या", Libra: "तुला", Scorpio: "वृश्चिक", Sagittarius: "धनु",
  Capricorn: "मकर", Aquarius: "कुंभ", Pisces: "मीन"
};

export function MainNav() {
  const pathname = usePathname();
  const { locale, tr, preview } = useLanguage();
  const navHref = locale === "hi" ? hindiNavigationHref : (path: string) => path;
  const previewNav: Record<string, keyof NonNullable<typeof preview>["copy"]>={Home:"home",Kundli:"kundli",Horoscope:"horoscope",Panchang:"panchang",Puja:"puja",Reports:"reports",Shop:"shop",Consultation:"consultation"};
  const navText = (label: string) => {
    if (preview && Object.hasOwn(previewNav, label)) return preview.copy[previewNav[label]];
    if (locale === "en" && label === "Kundli") return "Free Kundli";
    if (locale === "en" && label === "Consultation") return "Consultations";
    if (locale === "hi" && Object.hasOwn(hindiSecondaryNavigation, label)) return hindiSecondaryNavigation[label];
    if (locale === "hinglish" && label === "Check consultation availability") return "Consultation ka time dekhein";
    if (locale === "hinglish" && label === "Send a written question") return "Sawaal likh kar bhejein";
    if (locale === "hi" && label === "Puja") return "पूजा";
    if (locale === "hi" && label === "About Us") return tr("navAboutUs");
    if (locale === "hi" && label === "Daily Horoscope") return tr("dailyHoroscope");
    return Object.hasOwn(primaryNavigationKeys, label) ? tr(primaryNavigationKeys[label]) : label;
  };
  const homeLabel = locale === "hi" ? `Naksharix ${tr("navHome")}` : undefined;
  const [open, setOpen] = useState(false);
  const [mobileUser, setMobileUser] = useState<{ effectiveRole?: string | null; role?: string | null } | null>(null);
  const [mobileAuthReady, setMobileAuthReady] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headerRowRef = useRef<HTMLDivElement>(null);
  const brandRef = useRef<HTMLDivElement>(null);
  const primaryNavRef = useRef<HTMLElement>(null);
  const desktopActionsRef = useRef<HTMLDivElement>(null);
  const [compactNavigation, setCompactNavigation] = useState(false);

  useEffect(() => {
    if (!open || !dialogRef.current) return;
    const dialog = dialogRef.current;
    const opener = menuButtonRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // showModal supplies native focus containment and makes the rest of the
    // document inert, including controls in other portals.
    dialog.showModal();
    closeButtonRef.current?.focus();
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      opener?.focus();
    };
  }, [open]);

  useEffect(() => {
    const row = headerRowRef.current;
    const brand = brandRef.current;
    const nav = primaryNavRef.current;
    const actions = desktopActionsRef.current;
    if (!row || !brand || !nav || !actions) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!window.matchMedia("(min-width: 1280px)").matches) {
          setCompactNavigation(false);
          return;
        }
        const rowStyle = getComputedStyle(row);
        const navStyle = getComputedStyle(nav);
        const items = Array.from(nav.children).filter((element) => getComputedStyle(element).display !== "none");
        const navWidth = items.reduce((total, element) => total + element.getBoundingClientRect().width, 0)
          + Math.max(0, items.length - 1) * (parseFloat(navStyle.columnGap) || 0);
        const available = row.clientWidth - parseFloat(rowStyle.paddingLeft) - parseFloat(rowStyle.paddingRight);
        const required = brand.getBoundingClientRect().width + navWidth + actions.getBoundingClientRect().width
          + 2 * (parseFloat(rowStyle.columnGap) || 0);
        const compact = required > available + 1;
        setCompactNavigation(compact);
        if (!compact) setOpen(false);
      });
    };
    // Observe the intrinsic link/action boxes as well as the viewport. Native
    // text-only zoom enlarges these while leaving the CSS viewport unchanged.
    const observer = new ResizeObserver(measure);
    for (const element of [row, brand, actions, ...Array.from(nav.children)]) observer.observe(element);
    window.addEventListener("resize", measure);
    document.fonts.addEventListener("loadingdone", measure);
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [locale, pathname]);

  useEffect(() => {
    const nav = primaryNavRef.current;
    const actions = desktopActionsRef.current;
    if (compactNavigation && (nav?.contains(document.activeElement) || actions?.contains(document.activeElement))) menuButtonRef.current?.focus();
    if (nav) nav.inert = compactNavigation;
    if (actions) actions.inert = compactNavigation;
  }, [compactNavigation, pathname]);

  useEffect(() => {
    // Close the mobile dialog after client-side navigation (including back).
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setMobileAuthReady(false);
    fetch("/api/auth/me", { cache: "no-store", credentials: "same-origin" })
      .then(async response => {
        if (!response.ok) {
          await response.arrayBuffer();
          return null;
        }
        return (await response.json()).data?.user ?? null;
      })
      .then(value => { if (active) setMobileUser(value); })
      .catch(() => { if (active) setMobileUser(null); })
      .finally(() => { if (active) setMobileAuthReady(true); });
    return () => { active = false; };
  }, [open]);

  const mobilePortalRole = mobileUser?.effectiveRole ?? mobileUser?.role;
  const mobileAstrologer = mobilePortalRole === "ASTROLOGER" || mobilePortalRole === "CONSULTANT";

  if (pathname.startsWith("/astrologer")) return null;

  return (
    <div className="sticky top-0 z-50 w-full">
      <header
        className={cn("w-full transition-all duration-300", styles.header)}
        data-header-compact={compactNavigation || undefined}
        style={{
          background: "rgba(255, 251, 247, 0.97)",
          backdropFilter: "blur(22px) saturate(145%)",
          WebkitBackdropFilter: "blur(22px) saturate(145%)",
          borderBottom: "1px solid rgba(126,39,37,0.16)",
          boxShadow: "0 7px 22px rgba(76,32,27,0.07)"
        }}
      >
        <p className="nx-reference-promo">
          <span>{locale === "hi" ? "NAKSHARIX • वैदिक ज्योतिष, पारंपरिक ज्ञान और व्यक्तिगत मार्गदर्शन" : "NAKSHARIX  |  Vedic heritage, thoughtfully designed for today"}</span>
          <Link href={locale === "hi" ? navHref("/learn/kundli-explained") : "/learn"}>{locale === "hi" ? "वैदिक ज्योतिष सीखें" : "Explore free learning"} <span aria-hidden="true">→</span></Link>
        </p>
        {preview?<p role="status" lang="en" className="px-4 py-2 text-xs text-center bg-[#fff4df] text-[#633b28] border-b border-[#d9b99f]">Draft translation preview: {preview.nativeName}. Only selected navigation and public labels are translated; other content, reports, account and payments retain their existing language. <span className="block">Traditional astrology is for personal reflection, not guaranteed prediction or professional advice.</span></p>:null}
        <div ref={headerRowRef} data-compact-navigation={compactNavigation || undefined} className={cn("nx-main-header-row mx-auto flex h-14 w-full min-w-0 items-center gap-2 px-3 sm:gap-4 sm:px-5 lg:px-8", styles.headerRow)}>
          <div ref={brandRef} data-header-brand className="nx-main-brand flex min-w-0 flex-1 items-center xl:min-w-[10rem] xl:flex-none">
            <BrandLogo className="max-w-full" href={navHref("/")} homeLabel={homeLabel} />
          </div>

          <nav ref={primaryNavRef} className="nx-main-primary-nav hidden min-w-0 flex-1 items-center justify-center gap-0.5 xl:flex" aria-label="Primary navigation" lang={preview?.code} dir={preview?.direction} aria-hidden={compactNavigation || undefined}>
            {navLinks.map((item) => {
              if (item.label === "Horoscope") {
                return <HoroscopeMenu key={item.href} pathname={pathname} label={navText("Horoscope")} navHref={navHref} navText={navText} />;
              }
              const href = navHref(item.href);
              const active = isActive(pathname, href, item.active);
              return (
                <Link key={item.href} href={href} aria-current={active ? "page" : undefined} className={navLinkClass(active)}>
                  {navText(item.label)}
                </Link>
              );
            })}
            <MoreMenu label={navText("More")} pathname={pathname} navHref={navHref} navText={navText} />
          </nav>

          <div className="nx-main-actions ml-auto flex flex-shrink-0 items-center gap-1 border-l border-[rgba(126,39,37,0.15)] pl-2 sm:gap-2 sm:pl-3">
            <div ref={desktopActionsRef} aria-hidden={compactNavigation || undefined} className={cn("hidden items-center xl:flex", styles.desktopActions)}>
            <div className="nx-header-desktop-actions hidden xl:flex items-center gap-1">
              <LanguageSwitcher className="w-auto min-w-12" />
              <ThemeToggle />
              <Link href="/search" aria-label="Search the website" className="nx-gallery-icon-link"><Search size={18}/></Link>
              <Link href="/saved-reports" aria-label="Saved reports" className="nx-gallery-icon-link"><Heart size={18}/></Link>
            </div>
            <Link href="/cart" aria-label="View shopping cart" className="nx-header-cart hidden xl:inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#702536] hover:bg-[#fff1e7]"><ShoppingCart size={19}/></Link>
            <Link href="/orders" className="nx-header-utility hidden rounded-lg px-3 py-2 text-xs font-bold text-[#702536] hover:bg-[#fff1e7]">{locale === "hi" ? "मेरे ऑर्डर" : "My Orders"}</Link>
            <Link href="/puja-bookings" className="nx-header-utility hidden rounded-lg px-2 py-2 text-xs font-bold text-[#702536] hover:bg-[#fff1e7]">{locale === "hi" ? "मेरी पूजाएँ" : "My Pujas"}</Link>
            <div className="hidden xl:block nx-gallery-account"><AuthProfileMenu showGalleryLabel /></div>
            <Link
              href={navHref("/kundli")}
              className="hidden items-center justify-center px-4 text-xs font-bold transition-all duration-200 hover:-translate-y-0.5"
              style={{
                background: "linear-gradient(135deg, #f7d17a, #c98924)",
                color: "#17181d",
                height: "38px",
                borderRadius: "14px",
                boxShadow: "0 10px 28px rgba(201,137,36,0.28)",
                textDecoration: "none"
              }}
            >
              {locale === "hi" ? "कुंडली बनाएँ" : "Get Started"}
            </Link>
            </div>
            <Button
              ref={menuButtonRef}
              variant="outline"
              size="icon"
              className={cn("border-[rgba(138,43,56,0.28)] bg-[#fff8ee] text-[#852f3c] hover:bg-[#f8e5d4] xl:hidden", styles.menuButton)}
              aria-label="Open navigation menu"
              aria-expanded={open}
              aria-controls="naksharix-mobile-sidebar"
              onClick={() => setOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {open ? createPortal(
          <dialog
            ref={dialogRef}
            className={cn("fixed inset-0 z-[200] m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-black/40 p-0 backdrop-blur-sm", styles.navigationDialog)}
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
            onCancel={(event) => { event.preventDefault(); setOpen(false); }}
            onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
            onKeyDown={(event) => {
              if (event.key !== "Tab" || event.defaultPrevented) return;
              const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), [tabindex]"))
                .filter((element) => element.tabIndex >= 0 && element.getClientRects().length && getComputedStyle(element).visibility !== "hidden");
              const first = controls[0], last = controls.at(-1);
              // Chromium can move from a native modal's final control into
              // browser chrome. Keep both keyboard directions within this
              // navigation task; native modality still protects the page.
              if (event.shiftKey && document.activeElement === first && last) {
                event.preventDefault(); last.focus();
              } else if (!event.shiftKey && document.activeElement === last && first) {
                event.preventDefault(); first.focus();
              }
            }}
          >
            <aside id="naksharix-mobile-sidebar" className="ml-auto h-full w-[min(88vw,23.75rem)] overflow-y-auto overscroll-contain border-l border-[rgba(20,20,20,0.08)] bg-[rgba(255,255,255,0.98)] p-5 shadow-2xl">
              <div className={cn("flex flex-wrap items-center justify-between gap-3", styles.drawerHeading)}>
                <BrandLogo className="max-w-full" href={navHref("/")} homeLabel={homeLabel} />
                <Button ref={closeButtonRef} variant="outline" size="icon" className="ml-auto shrink-0 border-[rgba(20,20,20,0.08)] bg-white text-[#3a3a3c]" aria-label="Close navigation menu" onClick={() => setOpen(false)}>
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <div className="mt-6 rounded-xl border border-[#e5c5a5] bg-[#fff6e9] p-3">
                <LanguageSwitcher drawerLabel={preview?.copy.chooseLanguage ?? (locale === "hi" ? "भाषा चुनें" : "Choose language")} />
              </div>
              <div className="mt-4 grid gap-2" aria-label="Mobile account navigation">
                {!mobileAuthReady ? (
                  <p className="rounded-xl border border-[#e6c6a9] bg-[#fff8ee] px-4 py-3 text-sm text-[#66454c]" role="status">Checking account…</p>
                ) : mobileAstrologer ? (
                  <>
                    <Link href="/astrologer/dashboard" onClick={() => setOpen(false)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#76263b] px-4 py-3 text-sm font-bold text-[#fff8ee] hover:bg-[#5c1b30]">
                      <LayoutDashboard className="h-5 w-5" aria-hidden="true" /> Astrologer Dashboard
                    </Link>
                    <Link href="/astrologer/profile" onClick={() => setOpen(false)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#d8ac8f] bg-[#fff9ef] px-4 py-3 text-sm font-bold text-[#74263b]">
                      <UserRound className="h-5 w-5" aria-hidden="true" /> Professional Profile
                    </Link>
                  </>
                ) : mobileUser ? (
                  <Link href="/profile" onClick={() => setOpen(false)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#76263b] px-4 py-3 text-sm font-bold text-[#fff8ee]">
                    <UserRound className="h-5 w-5" aria-hidden="true" /> My account
                  </Link>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <Link href="/login" onClick={() => setOpen(false)} className="flex min-h-12 items-center justify-center rounded-xl bg-[#76263b] px-3 py-3 text-sm font-bold text-[#fff8ee]">Sign in</Link>
                    <Link href="/profile" onClick={() => setOpen(false)} className="flex min-h-12 items-center justify-center rounded-xl border border-[#d8ac8f] bg-[#fff9ef] px-3 py-3 text-sm font-bold text-[#74263b]">My account</Link>
                  </div>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-3 rounded-lg bg-[#fff5e8] p-3">
                <ThemeToggle />
                <Link href="/search" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold text-[#792b3d]"><Search size={17}/> {preview?.copy.search ?? (locale === "hi" ? "खोजें" : "Search")}</Link>
                <Link href="/cart" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold text-[#792b3d]"><ShoppingCart size={17}/> Cart</Link>
                <Link href="/orders" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold text-[#792b3d]">My Orders</Link>
                <Link href="/puja-bookings" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold text-[#792b3d]">My Pujas</Link>
              </div>
              <div className="mt-3 grid gap-2">
                {[...navLinks, ...moreLinks].map((item) => (
                  <Link
                    key={`${item.href}:${item.label}`}
                    href={navHref(item.href)}
                    onClick={() => setOpen(false)}
                    className="rounded-xl border border-[rgba(148,67,56,0.16)] bg-[#fffcf8] px-4 py-3 text-sm font-semibold text-[#4e3038] hover:bg-[#fff0e4]"
                  >
                    {navText(item.label)}
                  </Link>
                ))}
              </div>
            </aside>
          </dialog>, document.body
        ) : null}
      </header>
    </div>
  );
}

// Keep the server-rendered CSS fallback, then track actual pointer/focus events
// as well. A navigation or hydration relayout must not depend solely on :hover.
function useDesktopDisclosure(routeKey: string) {
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const element=root.current;
    if(!element)return;
    // Native document-capture input, independent of React's delegated
    // pointer-enter bookkeeping. Reconcile real hit targets after hydration
    // and font/layout changes, including a stationary mouse on navigation.
    let point:{x:number;y:number}|null=null;
    let outside=false,inside=false,disposed=false,lastTouch=0;
    const update=(value:boolean)=>{
      if(inside===value)return;
      inside=value;setHover(value);
      // Escape stays effective until a real exit and re-entry.
      if(value)setDismissed(false);
    };
    const reconcile=()=>{
      if(disposed||document.visibilityState!=="visible")return;
      if(outside||!element.isConnected||!element.getClientRects().length){update(false);return;}
      if(point){
        const hit=document.elementFromPoint(point.x,point.y);
        update(!!hit&&element.contains(hit));
      }else update(element.matches(":hover"));
    };
    const viewport=document.documentElement;
    const touch=(event:MouseEvent)=>"pointerType" in event&&(event as globalThis.PointerEvent).pointerType==="touch";
    const reset=()=>{outside=true;point=null;update(false);};
    const move=(event:MouseEvent)=>{
      if(touch(event)){lastTouch=Date.now();reset();return;}
      if(!("pointerType" in event)&&Date.now()-lastTouch<800)return;
      outside=false;point={x:event.clientX,y:event.clientY};reconcile();
    };
    const enter=(event:MouseEvent)=>{
      if(touch(event)){lastTouch=Date.now();reset();return;}
      if(Date.now()-lastTouch<800)return;
      // A boundary event can be generated by an unrelated DOM replacement.
      // It must never replace an already observed physical mouse position.
      if(point&&!outside)return;
      const hit=document.elementFromPoint(event.clientX,event.clientY);
      if(!(event.target instanceof Node)||!hit||!(hit===event.target||hit.contains(event.target)))return;
      move(event);
    };
    const leave=(event:MouseEvent)=>{
      // Only leaving the actual document viewport invalidates the last
      // pointer sample. A bubbling mouseout with relatedTarget=null is NOT
      // evidence of a viewport exit (e.g. removing a hydrated child).
      if(event.target!==viewport||event.relatedTarget!==null)return;
      // Actual Firefox trace: the root emits pointerleave and mouseleave
      // with a null related target at (488,70), while elementFromPoint
      // still returns the Horoscope link. That is not a physical exit.
      const x=event.clientX,y=event.clientY;
      const interior=x>1&&y>1&&x<viewport.clientWidth-1&&y<viewport.clientHeight-1;
      if(interior&&document.elementFromPoint(x,y)){
        reconcile();
        return;
      }
      reset();
    };
    const blur=reset;
    setHover(false);setFocus(element.contains(document.activeElement));
    setPinned(false);setDismissed(false);
    const movement=["pointermove","mousemove"] as const;
    const entry=["pointerover","mouseover"] as const;
    for(const name of movement)document.addEventListener(name,move,true);
    for(const name of entry)document.addEventListener(name,enter,true);
    viewport.addEventListener("pointerleave",leave);
    viewport.addEventListener("mouseleave",leave);
    window.addEventListener("blur",blur);
    window.addEventListener("resize",reconcile);
    // Bounded-rate repair of a missed native event / changed hit target;
    // no hidden-tab polling work or synthetic pointer dispatch.
    const timer=window.setInterval(reconcile,250);
    const frame=window.requestAnimationFrame(reconcile);
    void document.fonts.ready.then(reconcile);
    reconcile();setReady(true);
    return()=>{
      disposed=true;window.clearInterval(timer);window.cancelAnimationFrame(frame);
      for(const name of movement)document.removeEventListener(name,move,true);
      for(const name of entry)document.removeEventListener(name,enter,true);
      viewport.removeEventListener("pointerleave",leave);
      viewport.removeEventListener("mouseleave",leave);
      window.removeEventListener("blur",blur);window.removeEventListener("resize",reconcile);
    };
  },[routeKey]);
  useEffect(()=>{
    if(!pinned)return;
    const outside=(event:globalThis.PointerEvent)=>{
      if(event.target instanceof Node&&!root.current?.contains(event.target)){setPinned(false);setFocus(false);setDismissed(true);}
    };
    document.addEventListener("pointerdown",outside);
    return()=>document.removeEventListener("pointerdown",outside);
  },[pinned]);
  const onFocusCapture = (event: FocusEvent<HTMLDivElement>) => {
    setFocus(true);
    if(!event.currentTarget.contains(event.relatedTarget as Node|null))setDismissed(false);
  };
  const onBlurCapture = (event: FocusEvent<HTMLDivElement>) => {
    if(!event.currentTarget.contains(event.relatedTarget as Node|null)){
      setFocus(false);setPinned(false);
    }
  };
  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if(event.key==="Escape"){
      event.preventDefault();event.stopPropagation();
      trigger.current?.focus();setPinned(false);setDismissed(true);
    }
    if(event.key==="ArrowDown"&&event.target===trigger.current){
      event.preventDefault();
      // Commit the expanded state before focusing a previously hidden link.
      flushSync(()=>{setDismissed(false);setPinned(true);});
      root.current?.querySelector<HTMLElement>(".nx-nav-dropdown-link")?.focus();
    }
  };
  const open=!dismissed&&(hover||focus||pinned);
  return {root,trigger,open,toggle:()=>{if(pinned){setPinned(false);setDismissed(true);}else{setPinned(true);setDismissed(false);}},props:{
    "data-menu-ready":ready?"true":"false","data-menu-open":open?"true":"false","data-menu-dismissed":dismissed?"true":"false",
    onFocusCapture,onBlurCapture,onKeyDown
  }};
}

type LocalizedMenu = { navHref: (href: string) => string; navText: (label: string) => string };

function HoroscopeMenu({ pathname, label, navHref, navText }: { pathname: string; label: string } & LocalizedMenu) {
  const href = navHref("/daily-horoscope");
  const active = pathname === href || pathname.includes("horoscope") || pathname.includes("zodiac");
  const menu=useDesktopDisclosure(pathname);
  return (
    <div ref={menu.root} {...menu.props} className="group relative" data-nav-parent="horoscope">
      <Link ref={node=>{menu.trigger.current=node;}} href={href} aria-current={pathname === href ? "page" : undefined} aria-expanded={menu.open} aria-controls="nx-horoscope-dropdown" className={navLinkClass(active)}>{label}</Link>
      <div className="nx-nav-dropdown invisible pointer-events-auto absolute left-1/2 top-full z-[1000] w-[480px] max-w-[calc(100vw-24px)] -translate-x-1/2 rounded-xl p-4 opacity-0 transition-[opacity,visibility] duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100" id="nx-horoscope-dropdown" role="region" aria-label="Horoscope options" style={dropdownStyle}>
        <div className="grid grid-cols-[160px_1fr] gap-4 text-left">
          <MenuColumn title="Horoscopes" links={horoscopeOptions} navHref={navHref} navText={navText} />
          <div>
            <p className="nx-nav-dropdown-heading px-2 pb-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-[#f8d394]">{navText("Zodiac Signs")}</p>
            <div className="grid grid-cols-3 gap-1">
              {zodiacSigns.map((item) => <DropdownLink key={item.href} item={{ ...item, label: navText(item.label) }} compact />)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MoreMenu({ label, pathname, navHref, navText }: { label: string; pathname: string } & LocalizedMenu) {
  const menu=useDesktopDisclosure(pathname);
  return (
    <div ref={menu.root} {...menu.props} className="nx-gallery-more group relative" data-nav-parent="more">
      <button ref={node=>{menu.trigger.current=node;}} type="button" aria-expanded={menu.open} aria-controls="nx-more-dropdown" onClick={menu.toggle} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-[#492b32] transition hover:text-[#9b2d36]">{label}</button>
      <div className="nx-nav-dropdown invisible pointer-events-auto absolute right-0 top-full z-[1000] w-[460px] max-w-[calc(100vw-24px)] rounded-xl p-4 opacity-0 transition-[opacity,visibility] duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100" style={dropdownStyle} id="nx-more-dropdown" role="region" aria-label="More site sections">
        <div className="grid grid-cols-3 gap-4 text-left">
          <MenuColumn title="Explore" links={exploreLinks} navHref={navHref} navText={navText} />
          <MenuColumn title="Tools" links={toolsLinks} navHref={navHref} navText={navText} />
          <MenuColumn title="Services" links={serviceLinks} navHref={navHref} navText={navText} />
        </div>
      </div>
    </div>
  );
}

function MenuColumn({ title, links, navHref, navText }: { title: string; links: readonly { label: string; href: string }[] } & LocalizedMenu) {
  return (
    <div>
      <p className="nx-nav-dropdown-heading px-2 pb-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-[#f8d394]">{navText(title)}</p>
      <div className="grid gap-0.5">
        {links.map((item) => <DropdownLink key={item.href} item={{ href: navHref(item.href), label: navText(item.label) }} />)}
      </div>
    </div>
  );
}

function DropdownLink({ item, compact = false }: { item: { label: string; href: string }; compact?: boolean }) {
  return (
    <Link href={item.href} className={cn("nx-nav-dropdown-link block rounded-lg text-xs font-semibold leading-5 text-[#fff7e8] transition-colors hover:bg-white/10 hover:text-[#ffe0a2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f6d68e]", compact ? "px-2 py-2" : "px-2.5 py-2")}>
      {item.label}
    </Link>
  );
}

function navLinkClass(active: boolean) {
  return cn(
    "flex items-center gap-0.5 px-2 py-1 text-[13px] font-semibold text-[#492b32] transition hover:text-[#9b2d36]",
    active ? "rounded-none border-b-2 border-[#f2c56b] px-1 py-0.5 font-bold text-[#9b2d36]" : ""
  );
}

function isActive(pathname: string, href: string, activePaths: readonly string[]) {
  if (href === "/" || href === "/hi") return pathname === href;
  return pathname === href || activePaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
