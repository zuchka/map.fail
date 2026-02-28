import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { auth } from "~/lib/auth";
import { db } from "~/lib/db";

export const createTRPCContext = async () => {
  const session = await auth();
  return { session, db };
};

const t = initTRPC.context<typeof createTRPCContext>().create({
  transformer: superjson,
});

export const router = t.router;
export const publicProcedure = t.procedure;
export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.session?.user) throw new TRPCError({ code: "UNAUTHORIZED" });
  return next({ ctx: { ...ctx, user: ctx.session.user as { id: string; email?: string | null; name?: string | null; image?: string | null } } });
});
