import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { Role } from "@prisma/client";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";
import { retryTransientDatabaseRead } from "@/lib/db-transient";
import { env } from "@/lib/env";
import { PASSWORD_RESET_PURPOSE,resetSessionIsStale } from "@/lib/auth/password-reset-contract";
import { claimPublicAuthQuota, trustedPublicClientIp } from "@/lib/auth/public-quota";

const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
const adminCredentialsEnabled = Boolean(env.ADMIN_EMAIL && env.ADMIN_PASSWORD);
const providers = [];

if (googleEnabled) {
  providers.push(
    Google({
      clientId: env.GOOGLE_CLIENT_ID!,
      clientSecret: env.GOOGLE_CLIENT_SECRET!,
      profile(profile) {
        const email = profile.email as string | undefined;
        const name = (profile.name as string | undefined) ?? email?.split("@")[0] ?? "Naksharix User";
        return {
          id: profile.sub as string,
          name,
          email,
          image: profile.picture as string | undefined,
          emailVerified: profile.email_verified ? new Date() : null,
          role: "USER" as const
        };
      }
    })
  );
}

if (adminCredentialsEnabled) {
  providers.push(
    Credentials({
      id: "admin-credentials",
      name: "Admin Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        loginMode: { label: "Login Mode", type: "text" }
      },
      async authorize(credentials, request) {
        // The Auth.js credentials callback is a second password entry point.
        // Share the durable quota with /api/auth/login before testing credentials;
        // a storage failure must also fail closed through Auth.js error handling.
        const allowed = await claimPublicAuthQuota({
          scope: "login-ip",
          key: trustedPublicClientIp(request),
          limit: 8,
          windowSeconds: 60
        });
        if (!allowed) return null;
        const email = typeof credentials?.email === "string" ? credentials.email.trim().toLowerCase() : "";
        const password = typeof credentials?.password === "string" ? credentials.password : "";
        const rawLoginMode = typeof credentials?.loginMode === "string" ? credentials.loginMode : "USER";
        const effectiveRole = rawLoginMode === "ASTROLOGER" || rawLoginMode === "CONSULTANT" || rawLoginMode === "ADMIN" ? rawLoginMode : "USER";
        const adminEmail = env.ADMIN_EMAIL?.trim().toLowerCase();
        const adminPassword = env.ADMIN_PASSWORD ?? "";
        if (!adminEmail || !adminPassword || email !== adminEmail || !constantTimeEqual(password, adminPassword)) return null;

        const user = await prisma.user.upsert({
          where: { email: adminEmail },
          update: { role: Role.ADMIN, name: "Naksharix Admin", emailVerified: new Date() },
          create: { email: adminEmail, name: "Naksharix Admin", role: Role.ADMIN, emailVerified: new Date() }
        });

        return { id: user.id, email: user.email, name: user.name, image: user.image, role: user.role, effectiveRole, isAdminLogin: true, canBypassPayment: true };
      }
    })
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login"
  },
  providers,
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.authenticatedAt=Date.now();
        token.id = user.id;
        token.role = user.role;
        token.effectiveRole = user.effectiveRole ?? (user.role === "ADMIN" || user.role === "SUPER_ADMIN" ? "ADMIN" : user.role === "ASTROLOGER" || user.role === "CONSULTANT" ? user.role : "USER");
        token.isAdminLogin = Boolean(user.isAdminLogin);
        token.canBypassPayment = Boolean(user.isAdminLogin);
      }
      const sessionEmail = token.email;
      if (sessionEmail) {
        // Role lookup is read-only; never retry credential or account mutations.
        const dbUser = await retryTransientDatabaseRead(() => prisma.user.findUnique({ where: { email: sessionEmail }, select: { id: true, role: true } }));
        if (!dbUser || (token.id && token.id !== dbUser.id) ||
            (token.isAdminLogin && dbUser.role !== "ADMIN" && dbUser.role !== "SUPER_ADMIN")) return null;
        const reset=await retryTransientDatabaseRead(()=>prisma.otpToken.findFirst({where:{userId:dbUser.id,email:sessionEmail.toLowerCase(),purpose:PASSWORD_RESET_PURPOSE,consumedAt:{not:null}},orderBy:{consumedAt:"desc"},select:{consumedAt:true}}));
        const authenticatedAt=typeof token.authenticatedAt==="number"?token.authenticatedAt:(typeof token.iat==="number"?token.iat*1000:NaN);
        if(reset?.consumedAt&&resetSessionIsStale(authenticatedAt,reset.consumedAt.getTime()))return null;
        if(Number.isFinite(authenticatedAt))token.authenticatedAt=authenticatedAt;
        token.id = dbUser.id;
        token.role = dbUser.role;
        token.effectiveRole = token.isAdminLogin ? token.effectiveRole ?? "USER" : (dbUser.role === "ADMIN" || dbUser.role === "SUPER_ADMIN" ? "ADMIN" : dbUser.role === "ASTROLOGER" || dbUser.role === "CONSULTANT" ? dbUser.role : "USER");
        token.canBypassPayment = Boolean(token.isAdminLogin);
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.id ?? "");
        session.user.role = (token.role as typeof session.user.role | undefined) ?? "USER";
        session.user.effectiveRole = (token.effectiveRole as typeof session.user.effectiveRole | undefined) ?? "USER";
        session.user.isAdminLogin = Boolean(token.isAdminLogin);
        session.user.canBypassPayment = Boolean(token.isAdminLogin);
        session.user.name = session.user.name ?? "Naksharix User";
      }
      return session;
    }
  }
});

function constantTimeEqual(value: string, expected: string) {
  const left = Buffer.from(value);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}
