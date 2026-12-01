import type { Locale } from "@/lib/i18n";
import type { ZodiacSlug } from "@/lib/zodiac";

type ZodiacHomeCopy = {
  eyebrow:string; title:string; accent:string; description:string;
  artworkAlt:string; reflection:string; gridLabel:string; panchang:string;
  horoscope:string; signs:Record<ZodiacSlug,string>;
};

export const zodiacHomeCopy:Record<Locale,ZodiacHomeCopy> = {
  en: {
    eyebrow:"TODAY & THE ZODIAC",title:"Discover what the sky",accent:"symbolizes.",
    description:"Read your sign’s traditional horoscope or explore the Panchang based on the place and date you choose.",
    artworkAlt:"Complete golden zodiac wheel",reflection:"A moment for reflection, every day",gridLabel:"Choose your zodiac sign",panchang:"Explore the Panchang",horoscope:"horoscope",
    signs:{aries:"Aries",taurus:"Taurus",gemini:"Gemini",cancer:"Cancer",leo:"Leo",virgo:"Virgo",libra:"Libra",scorpio:"Scorpio",sagittarius:"Sagittarius",capricorn:"Capricorn",aquarius:"Aquarius",pisces:"Pisces"}
  },
  hi: {
    eyebrow:"आज और राशिचक्र",title:"जानें, आकाश किन बातों का",accent:"प्रतीक है।",
    description:"अपनी राशि का पारंपरिक राशिफल पढ़ें या अपने चुने हुए स्थान और तारीख का पंचांग देखें।",
    artworkAlt:"संपूर्ण स्वर्णिम राशिचक्र",reflection:"हर दिन आत्मचिंतन का एक पल",gridLabel:"अपनी राशि चुनें",panchang:"पंचांग देखें",horoscope:"राशिफल",
    signs:{aries:"मेष",taurus:"वृषभ",gemini:"मिथुन",cancer:"कर्क",leo:"सिंह",virgo:"कन्या",libra:"तुला",scorpio:"वृश्चिक",sagittarius:"धनु",capricorn:"मकर",aquarius:"कुंभ",pisces:"मीन"}
  },
  hinglish: {
    eyebrow:"AAJ AUR RASHICHAKRA",title:"Janiye, aakash kin baaton ka",accent:"prateek hai.",
    description:"Apni rashi ka paramparik rashifal padhein ya apni chuni hui jagah aur tareekh ka Panchang dekhein.",
    artworkAlt:"Poora sunahra rashichakra",reflection:"Har din aatmchintan ka ek pal",gridLabel:"Apni rashi chunein",panchang:"Panchang dekhein",horoscope:"Rashifal",
    signs:{aries:"Mesh",taurus:"Vrishabh",gemini:"Mithun",cancer:"Kark",leo:"Singh",virgo:"Kanya",libra:"Tula",scorpio:"Vrishchik",sagittarius:"Dhanu",capricorn:"Makar",aquarius:"Kumbh",pisces:"Meen"}
  }
};
