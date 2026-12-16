import { Suspense } from "react";
import { CosmicLoader } from "@/components/cosmic-loader";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/jwt";

export const dynamic = "force-dynamic";

async function DashboardWorkspace({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");
  if (user.effectiveRole === "ASTROLOGER" || user.effectiveRole === "CONSULTANT") redirect("/astrologer/dashboard");
  return <>{children}</>;
}



// Segment loading files sit below layouts; keep the authorization wait covered.
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<CosmicLoader />}><DashboardWorkspace>{children}</DashboardWorkspace></Suspense>;
}
