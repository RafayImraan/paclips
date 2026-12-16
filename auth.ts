import { PrismaAdapter } from "@auth/prisma-adapter";
import Google from "next-auth/providers/google";
import Resend from "next-auth/providers/resend";
import NextAuth, { type NextAuthConfig } from "next-auth";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";

const providers: NextAuthConfig["providers"] = [];
const databaseHost = env.DATABASE_URL ? new URL(env.DATABASE_URL).hostname : "";
const allowQaGoogleEmailLinking =
  process.env.NODE_ENV !== "production" &&
  process.env.DB_ENVIRONMENT === "qa" &&
  ["127.0.0.1", "localhost", "::1"].includes(databaseHost);

if (env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET) {
  providers.push(
    Google({
      clientId: env.AUTH_GOOGLE_ID,
      clientSecret: env.AUTH_GOOGLE_SECRET,
      // Google verifies account email ownership. Keep automatic linking limited
      // to local QA so seeded QA users can sign in without changing production auth.
      allowDangerousEmailAccountLinking: allowQaGoogleEmailLinking,
    }),
  );
}

if (env.AUTH_RESEND_KEY) {
  providers.push(
    Resend({
      apiKey: env.AUTH_RESEND_KEY,
          from: env.AUTH_EMAIL_FROM ?? "PACLIPS <login@example.com>",
    }),
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  providers,
  secret: env.AUTH_SECRET,
  trustHost: env.AUTH_TRUST_HOST === "true" || process.env.NODE_ENV !== "production",
  session: { strategy: "database" },
  pages: { signIn: "/login" },
  callbacks: {
    session({ session, user }) {
      if (session.user) {
        session.user.role = user.role;
        session.user.isSuspended = Boolean(user.suspendedAt);
      }
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      if (user.role !== "CREATOR" || !user.id) return;
      await prisma.creatorProfile.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });
    },
  },
});
