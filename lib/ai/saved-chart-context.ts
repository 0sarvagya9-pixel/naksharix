import { bindCalculationContract, calculationMethodContract } from "@/lib/astrology/calculation-contract";
import "server-only";
import { prisma } from "@/lib/db";
import { calculateInternalChart } from "@/lib/astrology/premium-engine/chart";

export async function savedChartContext(userId: string, id: string) {
  const birth = await prisma.kundliReport.findFirst({
    where: { id, userId },
    select: { dateOfBirth: true, timeOfBirth: true, latitude: true, longitude: true, timezone: true }
  });
  if (!birth) return null;
  const chart = calculateInternalChart(birth);
  return bindCalculationContract({
    method: calculationMethodContract.natal.aiContextLabel,
    ascendant: chart.ascendant.sign,
    moonSign: chart.moon.sign,
    lunarMansion: chart.nakshatra,
    planets: chart.planets.map(({ planet, sign, house }) => ({ planet, sign, house }))
  }, "ai_context");
}
