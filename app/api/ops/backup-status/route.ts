import { NextResponse } from "next/server";
import { recoveryHealth } from "@/lib/ops/daily-recovery";
import { publicGithubRecoveryHealth } from "@/lib/ops/github-recovery-health";

export const dynamic = 'force-dynamic';
export async function GET() {
  const [vercel, github] = await Promise.all([
    recoveryHealth().catch(() => ({ configured: true, operational: false, reason: 'backup_status_unavailable' })),
    process.env.VERCEL_ENV === 'production' ? publicGithubRecoveryHealth() : Promise.resolve({ operational: false as const, reason: 'production_check_only' })
  ]);
  const provider = vercel.operational ? 'vercel' : github.operational ? 'github' : null;
  const data = { ...(provider === 'github' ? github : vercel), provider, providers: { vercel, github } };
  return NextResponse.json({data}, {status:data.operational?200:503, headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
}
