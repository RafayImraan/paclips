import type { Role } from "@/generated/prisma/enums";
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: DefaultSession["user"] & {
      id: string;
      role: Role;
      isSuspended: boolean;
    };
  }

  interface User {
    role: Role;
    suspendedAt: Date | null;
  }
}
