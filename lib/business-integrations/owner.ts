import "server-only";
import { getAdminApiUser } from "@/lib/auth/roles";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";

export async function getBusinessOwnerAdmin() {
  const admin = await getAdminApiUser();
  if (!admin) return null;
  if (admin.role === "SUPER_ADMIN" || env.ADMIN_EMAIL?.toLowerCase() === admin.email.toLowerCase()) return admin;
  const count = await prisma.user.count({ where: { role: { in: ["ADMIN", "SUPER_ADMIN"] } } });
  return count === 1 ? admin : null;
}
