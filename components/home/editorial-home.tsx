"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { RoyalZodiacMedallion } from "@/components/horoscope/royal-zodiac-medallion";
import { zodiacSigns } from "@/lib/zodiac";
import { useLanguage } from "@/components/language-provider";
import { usePublicCopy } from "@/components/localized-public-copy";
import { zodiacHomeCopy } from "@/lib/zodiac-home-copy";
import { referencePhotoForProduct } from "@/lib/shop/real-photo-seeds";
import { pujaEditorialImage } from "@/lib/puja/editorial-photos";
import {
  ArrowLeft, ArrowRight, CalendarDays, ChevronRight, CircleHelp,
  Compass, Heart, MoonStar, Pause, Play, ShieldCheck, Sparkles, Sun, Users
} from "lucide-react";

const STARRY_SKY="/naksharix/ganesh-hero-light-saffron.jpg";
const GOLDEN_HORIZON="/naksharix/zodiac-wheel-gold.jpg";
const CONSULTATION_PHOTO="https://upload.wikimedia.org/wikipedia/commons/0/04/Astrologer.jpg";
const KUNDLI_PHOTO="https://upload.wikimedia.org/wikipedia/commons/2/2d/Kundali_02.png";
const REPORT_PHOTO="https://upload.wikimedia.org/wikipedia/commons/5/57/Kundali_01.png";
const heroSlides=[
{eyebrow:"NAKSHARIX / THE COSMIC JOURNEY",heading:"Decode your destiny,",accent:"design your future.",body:"Discover traditional Vedic wisdom through your birth chart, daily Panchang, personalized reports and thoughtful guidance.",image:STARRY_SKY,main:{label:"Generate free Kundli",href:"/kundli"},secondary:{label:"Explore astrology tools",href:"/free-calculators"}},
{eyebrow:"SACRED TRADITIONS / PUJA",heading:"Celebrate",accent:"sacred traditions.",body:"Puja services coming soon. New bookings and payments are temporarily paused.",image:pujaEditorialImage("griha-pravesh-puja",STARRY_SKY,"family"),main:{label:"Coming Soon",href:"/pujas"},secondary:{label:"Festival calendar",href:"/puja-calendar"}},
{eyebrow:"BIRTH CHART / REPORTS",heading:"Discover more",accent:"in your chart.",body:"Explore Kundli, compatibility, numerology and personalized report options.",image:REPORT_PHOTO,main:{label:"Explore reports",href:"/reports"},secondary:{label:"Create free Kundli",href:"/kundli"}},
{eyebrow:"PERSONAL GUIDANCE / CONSULTATION",heading:"Real questions,",accent:"thoughtful guidance.",body:"Browse approved astrologer profiles, session formats and written guidance options.",image:CONSULTATION_PHOTO,main:{label:"View consultations",href:"/consultation"},secondary:{label:"Ask a question",href:"/ask-astrologer"}},
{eyebrow:"SPIRITUAL SHOP / DISCOVER",heading:"Curated finds",accent:"for your practice.",body:"Discover Rudraksha malas, yantras and spiritual accessories with clear product details.",image:referencePhotoForProduct("rudraksha-mala")?.url||STARRY_SKY,main:{label:"Explore the Shop",href:"/shop"},secondary:{label:"My Orders",href:"/shop/orders"}},
{eyebrow:"PANCHANG / DAILY WISDOM",heading:"A little clarity",accent:"for every day.",body:"Understand Panchang, horoscopes and the traditional calendar for your location.",image:GOLDEN_HORIZON,main:{label:"Today's Panchang",href:"/panchang"},secondary:{label:"Daily Horoscope",href:"/daily-horoscope"}}
] as const;

const quickLinks = [
  { label: "Free Kundli", desc: "Birth-chart calculations", href: "/kundli", icon: MoonStar },
  { label: "Daily Horoscope", desc: "Discover your sign", href: "/daily-horoscope", icon: Sun },
  { label: "Kundli Matching", desc: "Traditional compatibility", href: "/matchmaking", icon: Heart },
  { label: "Panchang", desc: "Date and place based", href: "/panchang", icon: CalendarDays },
  { label: "Numerology", desc: "Explore the numbers", href: "/numerology", icon: Sparkles },
  { label: "Ask a Question", desc: "Private written enquiry", href: "/ask-astrologer", icon: CircleHelp }
] as const;

const services = [
  {
    number:"01",label:"Personal Kundli",copy:"Explore the traditional birth chart with time- and location-based inputs.",
    href:"/kundli",cta:"Create free Kundli",image:KUNDLI_PHOTO,alt:"Traditional Kundli chart reference, CC0"
  },
  {
    number:"02",label:"Expert Consultations",copy:"Read approved astrologer profiles and available session formats.",
    href:"/consultation",cta:"Explore consultations",image:CONSULTATION_PHOTO,alt:"Representative astrology consultation exhibition photograph"
  },
  {
    number:"03",label:"Personal Reports",copy:"Browse available personalized Kundli, match-making and numerology topics.",
    href:"/reports",cta:"View astrology reports",image:REPORT_PHOTO,alt:"Traditional Kundli chart reference, CC0"
  },
  {
    number:"04",label:"Traditional Puja",copy:"Puja services are coming soon. New bookings are paused.",
    href:"/pujas",cta:"Coming Soon",image:pujaEditorialImage("rudrabhishek","/naksharix/editorial-puja.svg","shiva"),alt:"Licensed representative photograph of Shiva Puja ritual context"
  },
  {
    number:"05",label:"Kundli Matching",copy:"Compare traditional chart inputs and learn about Guna Milan.",
    href:"/matchmaking",cta:"Check compatibility",image:"https://upload.wikimedia.org/wikipedia/commons/1/1a/Kundali_02a.png",alt:"Traditional North Indian Kundli chart, CC0"
  },
  {
    number:"06",label:"Your Daily Panchang",copy:"Understand the five traditional Panchang elements for a chosen place.",
    href:"/panchang",cta:"Explore Panchang",image:pujaEditorialImage("griha-pravesh-puja",STARRY_SKY,"family"),alt:"Representative ritual photograph"
  },
  {
    number:"07",label:"Spiritual Catalogue",copy:"Discover Rudraksha, malas and yantras with clear item enquiries.",
    href:"/shop",cta:"Explore the collection",image:referencePhotoForProduct("rudraksha-mala")?.url || "/shop/rudraksha-mala-illustration.svg",alt:"Licensed Rudraksha mala material photograph; exact sold item may differ"
  },
  {
    number:"08",label:"Free Learning",copy:"Start with original introductory lessons on charts, planets and Panchang.",
    href:"/learn",cta:"Start learning",image:"https://upload.wikimedia.org/wikipedia/commons/0/05/Kundali_01a.png",alt:"Traditional Kundli diagram, CC0"
  }
] as const;



const journeys = [
  {
    label: "Puja & traditions", eyebrow: "TRADITIONS",
    desc: "Puja services are coming soon; new bookings and payments are temporarily closed.",
    href: "/pujas", cta: "Explore Puja directory",
    image: "/naksharix/ganesh-hero-light-saffron.jpg",
    alt: "Traditional Ganesh devotional art"
  },
  {
    label: "Learn the foundations", eyebrow: "FREE LEARNING",
    desc: "Go from birth charts to the Panchang through four introductory lessons with linked calculators.",
    href: "/learn", cta: "Start learning",
    image: "/naksharix/editorial-learning.svg",
    alt: "Illustrated open Vedic learning book"
  },
  {
    label: "Spiritual catalogue", eyebrow: "CURATED DISCOVERY",
    desc: "Explore products, add items to your cart and complete secure checkout. Naksharix handles fulfilment.",
    href: "/shop", cta: "View catalogue",
    image: referencePhotoForProduct("rudraksha-mala")?.url || "/shop/rudraksha-mala-illustration.svg",
    alt: "Licensed Rudraksha mala reference photograph; not the exact stock item"
  }
] as const;

function SectionTitle({ eyebrow, title, copy }: { eyebrow: string; title: string; copy?: string }) {
  const {tx,attrs}=usePublicCopy();
  return (
    <div className="nx-ed-section-title">
      <span className="nx-ed-eyebrow" {...attrs(eyebrow)}>{tx(eyebrow)}</span>
      <h2 {...attrs(title)}>{tx(title)}</h2>
      {copy ? <p {...attrs(copy)}>{tx(copy)}</p> : null}
    </div>
  );
}

export function EditorialHome({featuredShopPrices={},pujaEnabled=false,availablePujaIds=[]}: {
 featuredShopPrices?: Record<string,number|null>;pujaEnabled?:boolean;availablePujaIds?:string[];
}) {
  const {locale,preview}=useLanguage();
  const {tx,attrs}=usePublicCopy();
  const zodiacCopy=zodiacHomeCopy[locale];
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [manuallyPaused, setManuallyPaused] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(true);
  const cosmosPhotoRef = useRef<HTMLDivElement>(null);
  const [cosmosBackgroundReady, setCosmosBackgroundReady] = useState(false);

  useEffect(() => {
    const photo = cosmosPhotoRef.current;
    if (!photo) return;
    if (typeof window.IntersectionObserver !== "function") {
      setCosmosBackgroundReady(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setCosmosBackgroundReady(true);
        observer.disconnect();
      }
    }, { rootMargin: "800px 0px" });
    observer.observe(photo);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (paused || manuallyPaused || reducedMotion) return;
    const timer = window.setInterval(() => setActive((index) => (index + 1) % heroSlides.length), 7500);
    return () => window.clearInterval(timer);
  }, [paused, manuallyPaused, reducedMotion]);

  const slide = active===1 && pujaEnabled ? {
    ...heroSlides[active],
    body: "Explore Puja topics and request your preferred date without paying; a Pandit and ceremony schedule must be confirmed first.",
    main: { label: "Explore available Pujas", href: "/pujas" }
  } : heroSlides[active];
  const displayServices = services.map(item => item.number==="04" && pujaEnabled
    ? {...item,copy:"Request a Puja date before payment; Pandit availability must be confirmed.",cta:"Explore available Pujas"}
    : item);
  const displayJourneys = journeys.map(item => item.label==="Puja & traditions" && pujaEnabled
    ? {...item,desc:"Explore Puja offerings; request a date and await actual Pandit confirmation before payment.",cta:"Browse available Pujas"}
    : item);
  const featuredPujaItems = [
    { id:"rudrabhishek", name:"Rudrabhishek", category:"shiva" },
    { id:"maha-lakshmi-puja", name:"Maha Lakshmi Puja", category:"devi" },
    { id:"navagraha-shanti-puja", name:"Navagraha Shanti", category:"graha" },
    { id:"griha-pravesh-puja", name:"Griha Pravesh Puja", category:"family" }
  ].filter(item=>!pujaEnabled||availablePujaIds.includes(item.id));

  function advance(direction: number) {
    setActive((index) => (index + direction + heroSlides.length) % heroSlides.length);
  }

  return (
    <div className="nx-editorial">
      <section className="nx-ed-hero nx-ed-hero--reference" aria-label={tx("Naksharix featured destinations")}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocusCapture={() => setPaused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
        }}>
        <div className="nx-ed-hero-imagery" aria-hidden="true">
          <div className="nx-ed-hero-photo is-active">
            <Image src="/images/premium-cosmic-bg-v2.webp" alt="" fill sizes="100vw"
              quality={85} className="nx-ed-photo" />
          </div>
        </div>
        <div className="nx-ed-hero-wash" aria-hidden="true" />
        <div className="nx-ed-hero-wheel" aria-hidden="true">
          <Image src="/images/naksharix-hero-right-visual.png" alt="" fill
            sizes="(max-width: 900px) 100vw, 55vw" quality={85} className="nx-ed-hero-wheel-image" />
        </div>
        <div className="nx-ed-container nx-ed-hero-inner">
          <div className="nx-ed-hero-copy" key={slide.eyebrow}>
            <span className="nx-ed-eyebrow nx-ed-eyebrow-on-dark">
              <Sparkles size={15} aria-hidden="true" /> {tx(slide.eyebrow)}
            </span>
            <h2>{tx(slide.heading)} <em>{tx(slide.accent)}</em></h2>
            <p>{tx(slide.body)}</p>
            <div className="nx-ed-actions">
              <Link className="nx-ed-button nx-ed-button-gold" href={slide.main.href}>
                {tx(slide.main.label)}<ArrowRight aria-hidden="true" size={17}/>
              </Link>
              <Link className="nx-ed-button nx-ed-button-outline" href={slide.secondary.href}>
                {tx(slide.secondary.label)}
              </Link>
            </div>
            <div className="nx-ed-hero-note">
              <ShieldCheck size={17} aria-hidden="true" />
              {tx("Free Vedic tools · Private account features · No guaranteed predictions")}
            </div>
          </div>
          <div className="nx-ed-heritage-card">
            <div className="nx-ed-heritage-card-top">
              <div>
                <span className="nx-ed-heritage-kicker">{tx("YOUR PERSONAL COSMIC GUIDE")}</span>
                <h2>{tx("Begin with your birth chart.")}</h2>
                <p>{tx("Enter your birth details securely on the Kundli page to discover your Vedic chart.")}</p>
              </div>
              <span className="nx-ed-heritage-mark"><MoonStar size={25} strokeWidth={1.5} aria-hidden="true"/></span>
            </div>
            <div className="nx-ed-heritage-divider" />
            <div className="nx-ed-heritage-options">
              <Link href="/kundli" className="nx-ed-heritage-option">
                <span className="nx-ed-heritage-option-icon"><MoonStar size={21} aria-hidden="true"/></span>
                <span><strong>{tx("Free Birth Kundli")}</strong><small>{tx("Planets, houses and charts")}</small></span>
                <ArrowRight size={17} aria-hidden="true"/>
              </Link>
              <Link href="/matchmaking" className="nx-ed-heritage-option">
                <span className="nx-ed-heritage-option-icon"><Heart size={21} aria-hidden="true"/></span>
                <span><strong>{tx("Kundli Matching")}</strong><small>{tx("Traditional compatibility insights")}</small></span>
                <ArrowRight size={17} aria-hidden="true"/>
              </Link>
              <Link href="/panchang" className="nx-ed-heritage-option">
                <span className="nx-ed-heritage-option-icon"><Sun size={21} aria-hidden="true"/></span>
                <span><strong>{tx("Today's Panchang")}</strong><small>{tx("Tithi, nakshatra and muhurat")}</small></span>
                <ArrowRight size={17} aria-hidden="true"/>
              </Link>
            </div>
            <Link href="/kundli" className="nx-ed-heritage-main-action">
              {tx("Create your free Kundli")} <ArrowRight size={18} aria-hidden="true"/>
            </Link>
            <p className="nx-ed-heritage-privacy"><ShieldCheck size={14} aria-hidden="true" /> {tx("Your birth details are entered on the dedicated Kundli page.")}</p>
          </div>
          <div className="nx-ed-slider-controls" aria-label={tx("Featured destinations")}>
            <button type="button" onClick={() => advance(-1)} aria-label={tx("Previous featured destination")}><ArrowLeft size={18}/></button>
            <div className="nx-ed-slider-dots">
              {heroSlides.map((item, index) => (
                <button type="button" aria-label={tx("Show slide") + " " + (index + 1)}
                  aria-current={index === active ? "true" : undefined}
                  className={index === active ? "is-active" : ""}
                  onClick={() => setActive(index)} key={item.eyebrow}/>
              ))}
            </div>
            <button type="button" onClick={() => advance(1)} aria-label={tx("Next featured destination")}><ArrowRight size={18}/></button>
            <button type="button" onClick={() => setManuallyPaused((value) => !value)}
              aria-label={tx(reducedMotion ? "Automatic slideshow disabled by reduced motion" : manuallyPaused ? "Play featured slideshow" : "Pause featured slideshow")}
              aria-pressed={manuallyPaused} disabled={reducedMotion}>
              {manuallyPaused ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </section>

      <section className="nx-ed-quick-section" aria-label="Popular astrology tools">
        <div className="nx-ed-container">
          <div className="nx-ed-quick-heading"><span>{tx("DISCOVER IN A CLICK")}</span><strong>{tx("Your cosmic toolkit")}</strong></div>
          <div className="nx-ed-quick-grid">
            {quickLinks.map(({ label, desc, href, icon: Icon }) => (
              <Link href={href} key={href} className="nx-ed-quick-link">
                <span className="nx-ed-quick-icon"><Icon size={22} strokeWidth={1.7} aria-hidden="true" /></span>
                <span className="nx-ed-quick-text"><strong>{tx(label)}</strong><small>{tx(desc)}</small></span>
                <ChevronRight size={15} className="nx-ed-arrow" aria-hidden="true"/>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="nx-ed-section nx-ed-services" aria-label={tx("Featured Naksharix services")}>
        <div className="nx-ed-container">
          <SectionTitle eyebrow="EXPLORE NAKSHARIX" title="Astrology, made personal." copy="Explore astrology tools and personal guidance at your own pace." />
          <div className="nx-ed-service-grid">
            {displayServices.map((item) => (
              <article className="nx-ed-service-card" key={item.href}>
                <Link href={item.href} className="nx-ed-card-image" aria-label={tx(item.cta)}>
                  <Image src={item.image} alt={tx(item.alt)} fill sizes="(max-width: 700px) 100vw, (max-width: 1080px) 50vw, 33vw"
                    quality={75} unoptimized />
                  <span className="nx-ed-card-number">{item.number}</span>
                </Link>
                <div className="nx-ed-card-body">
                  <h3>{tx(item.label)}</h3>
                  <p>{tx(item.copy)}</p>
                  <Link href={item.href} className="nx-ed-text-link">{tx(item.cta)}<ArrowRight size={17} aria-hidden="true"/></Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="nx-ed-cosmos-split" aria-labelledby="nx-ed-horoscope-title">
        <div className="nx-ed-container nx-ed-cosmos-inner">
          <div className="nx-ed-cosmos-photo" ref={cosmosPhotoRef} data-cosmos-background-ready={cosmosBackgroundReady ? "true" : "false"}>
            <noscript><style>{`body.naksh-page-bg #main-content .nx-editorial .nx-ed-cosmos-photo::before{background-image:url('/naksharix/zodiac-wheel-gold.jpg')}`}</style></noscript>
            <Image src={GOLDEN_HORIZON} alt={preview?tx("Complete golden zodiac wheel"):zodiacCopy.artworkAlt} fill sizes="(max-width: 850px) 100vw, 45vw" quality={85} />
            <div className="nx-ed-cosmos-photo-label"><Sun size={18} aria-hidden="true"/> <span lang={preview?.code} dir={preview?.direction}>{preview?.copy.reflection??zodiacCopy.reflection}</span></div>
          </div>
          <div className="nx-ed-cosmos-copy">
            <span className="nx-ed-eyebrow" lang={preview?.code} dir={preview?.direction}>{preview?.copy.todayZodiac??zodiacCopy.eyebrow}</span>
            <h2 id="nx-ed-horoscope-title" {...attrs("Discover what the sky")}>{preview?tx("Discover what the sky"):zodiacCopy.title} <em>{preview?tx("symbolizes."):zodiacCopy.accent}</em></h2>
            <p {...attrs("Read your sign’s traditional horoscope or explore the Panchang based on the place and date you choose.")}>{preview?tx("Read your sign’s traditional horoscope or explore the Panchang based on the place and date you choose."):zodiacCopy.description}</p>
            <div className="nx-ed-zodiac-grid" aria-label={preview?tx("Choose your zodiac sign"):zodiacCopy.gridLabel}>
              {zodiacSigns.map((sign) => (
                <Link href={`/horoscope/${sign.slug}`} key={sign.slug} aria-label={(preview?.signs[sign.slug]??zodiacCopy.signs[sign.slug]) + " " + (preview?.copy.horoscope??zodiacCopy.horoscope)} className="nx-royal-zodiac-tile">
                  <RoyalZodiacMedallion sign={sign.slug} />
                  <small className="nx-royal-zodiac-label" lang={preview?(preview.signs[sign.slug]===sign.name?"en":preview.code):undefined} dir={preview?(preview.signs[sign.slug]===sign.name?"ltr":preview.direction):undefined}>{preview?.signs[sign.slug]??zodiacCopy.signs[sign.slug]}</small>
                </Link>
              ))}
            </div>
            <Link className="nx-ed-text-link" href="/panchang">{preview?tx("Explore the Panchang"):zodiacCopy.panchang} <ArrowRight size={17} aria-hidden="true"/></Link>
          </div>
        </div>
      </section>

      <section className="nx-ed-section nx-ed-journey">
        <div className="nx-ed-container">
          <SectionTitle eyebrow="MORE TO DISCOVER" title="An entire world to explore." copy="Go beyond the calculator with traditional learning, thoughtful conversations and clearly described services." />
          <div className="nx-ed-journey-grid">
            {displayJourneys.map((item) => (
              <Link href={item.href} className="nx-ed-journey-card" key={item.href}>
                <Image src={item.image} alt={tx(item.alt)} fill sizes="(max-width: 720px) 100vw, 33vw" quality={72}/>
                <span className="nx-ed-journey-shade" aria-hidden="true"/>
                <span className="nx-ed-journey-body">
                  <small>{tx(item.eyebrow)}</small>
                  <strong>{tx(item.label)}</strong>
                  <span>{tx(item.desc)}</span>
                  <b>{tx(item.cta)}<ArrowRight size={16} aria-hidden="true"/></b>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>


      <section className="nx-ed-section" aria-label={tx("Featured spiritual products")}>
        <div className="nx-ed-container">
          <SectionTitle eyebrow="SACRED ESSENTIALS" title="Explore the spiritual catalogue."
            copy="Discover spiritual essentials and browse current prices." />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { id:"5-mukhi-rudraksha", name:"5 Mukhi Rudraksha" },
              { id:"dhan-yog-bracelet", name:"Dhan Yog Bracelet" },
              { id:"shri-yantra", name:"Shri Yantra" },
              { id:"rudraksha-mala", name:"Rudraksha Mala" }
            ].map(item=>(
              <article key={item.id} className="overflow-hidden rounded-2xl border border-[#d2aa6a]/35 bg-[#1d1328] text-white shadow-xl">
                <Link href={"/shop/"+item.id} className="block overflow-hidden" aria-label={"View "+item.name+" details and add to cart"}>
                  <Image src={referencePhotoForProduct(item.id)?.url || "/shop/"+item.id+"-illustration.svg"} alt={referencePhotoForProduct(item.id)?.alt || item.name+" illustration"}
                    width={540} height={390} unoptimized className="aspect-[4/3] w-full object-cover transition duration-300 hover:scale-105"/>
                </Link>
                <div className="p-5">
                  <h3 className="font-cinzel text-lg font-bold">{tx(item.name)}</h3>
                  {featuredShopPrices[item.id] ? <p className="mt-2 text-xl font-extrabold text-[#f5cc82]">
                    {new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(featuredShopPrices[item.id]!/100)}
                    <span className="ml-2 text-xs font-medium text-[#e2ced8]">{tx("Selling price · secure checkout")}</span>
                  </p> : <p className="mt-2 text-xs text-[#e2ced8]">{tx("See current selling price in Shop")}</p>}
                  <Link href={"/shop/"+item.id}
                    className="mt-4 inline-flex items-center gap-2 font-bold text-[#f5cc82]">
                    {tx("View item / Add to Cart")} <ArrowRight size={16}/>
                  </Link>
                </div>
              </article>
            ))}
          </div>
          <div className="mt-6 text-right">
            <Link href="/shop" className="inline-flex items-center gap-2 font-bold text-[#724012]">
              {tx("Explore all spiritual products")} <ArrowRight size={17}/>
            </Link>
          </div>
        </div>
      </section>

      <section className="nx-ed-section" aria-label={tx("Featured Puja topics")}>
        <div className="nx-ed-container">
          <SectionTitle eyebrow="PUJA TRADITIONS" title="Ceremonies for every occasion."
            copy={pujaEnabled
              ? "Explore available Puja services. Individual Pandit acceptance and schedule confirmation are required before payment."
              : "Our Puja services are coming soon. New bookings and online payments are temporarily unavailable."} />
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredPujaItems.map(item=>(
              <article key={item.id} className="overflow-hidden rounded-2xl border border-[#d2aa6a]/35 bg-[#1c1427] text-white">
                <Link href="/pujas"
                  aria-label={(pujaEnabled?"Explore available Puja — ":"Puja services coming soon — ")+item.name}>
                  <Image src={pujaEditorialImage(item.id,"/pujas/"+item.category+"-illustration.svg",item.category)} alt={item.name+" representative ritual photo"}
                    width={540} height={335} unoptimized className="aspect-[16/10] w-full object-cover transition duration-300 hover:scale-105" />
                </Link>
                <div className="p-5">
                  <h3 className="font-cinzel text-lg font-bold">{tx(item.name)}</h3>
                  <Link href="/pujas"
                    className="mt-4 inline-flex items-center gap-2 font-bold text-[#f5cc82]">
                    {tx(pujaEnabled ? "Request date" : "Coming Soon")} <ArrowRight size={16}/>
                  </Link>
                </div>
              </article>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap justify-end gap-5">
            <Link href="/puja-calendar" className="inline-flex items-center gap-2 font-bold text-[#724012]">
              {tx("Upcoming festivals")} <CalendarDays size={17}/>
            </Link>
            <Link href="/pujas" className="inline-flex items-center gap-2 font-bold text-[#724012]">
              {tx(pujaEnabled ? "Explore available Pujas" : "Puja Coming Soon")} <ArrowRight size={17}/>
            </Link>
          </div>
        </div>
      </section>

      <section className="nx-ed-section nx-ed-why">
        <div className="nx-ed-container nx-ed-why-inner">
          <div>
            <span className="nx-ed-eyebrow">{tx("GUIDANCE WITH CLARITY")}</span>
            <h2>{tx("Tradition, thoughtfully")} <em>{tx("translated.")}</em></h2>
            <p>{tx("NAKSHARIX brings together traditional calculation frameworks, account-linked access and clear explanations. We distinguish a published tool from a real human-delivered service.")}</p>
            <div className="nx-ed-why-points">
              <span><Compass size={18}/> {tx("Calculation-aware tools")}</span>
              <span><Users size={18}/> {tx("Approved consultation profiles")}</span>
              <span><ShieldCheck size={18}/> {tx("Clear limitations and privacy")}</span>
            </div>
            <div className="nx-ed-actions">
              <Link href="/about" className="nx-ed-button nx-ed-button-gold">{tx("Our approach")} <ArrowRight size={17}/></Link>
              <Link href="/disclaimer" className="nx-ed-text-link">{tx("How to use results responsibly")} <ChevronRight size={16}/></Link>
            </div>
          </div>
          <div className="nx-ed-why-art">
            <Image src="/naksharix/ganesh-hero-light-saffron.jpg"
              alt={tx("Saffron-toned Ganesh artwork illustrating spiritual traditions")}
              fill sizes="(max-width: 920px) 100vw, 44vw" quality={76}/>
          </div>
        </div>
      </section>

      <section className="nx-ed-end-cta">
        <div className="nx-ed-container nx-ed-end-inner">
          <span><MoonStar size={25} aria-hidden="true"/></span>
          <div>
            <h2>{tx("Every journey begins with a question.")}</h2>
            <p>{tx("Explore your birth chart, ask a written question or learn the foundations at your own pace.")}</p>
          </div>
          <Link className="nx-ed-button nx-ed-button-gold" href="/kundli">
            {tx("Begin with Kundli")} <ArrowRight size={18} aria-hidden="true"/>
          </Link>
        </div>
      </section>
      <p className="nx-ed-footnote">{tx("Explore traditional guidance, spiritual products and thoughtfully curated Puja services.")}</p>
    </div>
  );
}
