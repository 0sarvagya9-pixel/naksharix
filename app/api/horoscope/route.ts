import { NextRequest } from "next/server";
import { ok, handleApiError, validateJson } from "@/lib/api";
import { horoscopeRequestSchema } from "@/lib/validations/astrology";
import { readLanguageFromRequest } from "@/lib/server-language";
import { getHoroscopeContent } from "@/lib/horoscope/content";
import { annualApiContent } from "@/lib/horoscope/annual";
import { annualSigns, calendarYearInIndia } from "@/lib/horoscope/annual-rules";
import { fail } from "@/lib/api";

export async function POST(request: NextRequest) {
  try {
    const body = await validateJson(request, horoscopeRequestSchema);
    const locale = readLanguageFromRequest(request, body.locale);
    const sign=body.zodiac.toLowerCase();
    if(!annualSigns.some(s=>s.toLowerCase()===sign))return fail("Select a valid zodiac sign.",422);
    if(body.year!==undefined&&body.period!=="yearly")return fail("Year is supported only for yearly guidance.",422);
    const currentYear=calendarYearInIndia();
    if(body.year!==undefined&&Math.abs(body.year-currentYear)>1&&body.year!==2027)return fail("Select the previous, current or next calendar year, or the 2027 reference archive.",422);
    const result=body.period==="yearly"?annualApiContent(body.year??currentYear,sign,locale):getHoroscopeContent(body.period,sign,locale);
    return ok({
      horoscope: {
        ...body,
        locale,
        contentLocale:locale,
        content: result.overview,
        sections: result.sections,
        luckyNumber: body.period==="yearly"?null:Number(result.luckyNumber),
        ...("annualGuide" in result?{annualGuide:result.annualGuide}:{}),
        luckyColor: result.luckyColor,
        remedy: result.remedy,
        trustNote: locale === "hi" ? "ये राशि पर आधारित सामान्य विचार हैं। व्यक्तिगत फलादेश के लिए जन्मकुंडली की जाँची हुई गणना चाहिए।" : locale === "hinglish" ? "Yeh rashi par aadhaarit aam vichaar hain. Personal phaladesh ke liye janma kundli ki jaanchi hui ganana chahiye." : "General sign-based guidance only. Personalized prediction requires verified birth-chart calculation."
      }
    }, {headers:{"Content-Language":locale === "hinglish" ? "hi-Latn" : locale}});
  } catch (error) {
    return handleApiError(error);
  }
}
