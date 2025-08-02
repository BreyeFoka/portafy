import { ORPCError, os } from "@orpc/server";
import type { Context } from "./context";

// Base procedure with context
export const publicProcedure = os.$context<Context>();

// Auth middleware
const requireAuth = publicProcedure.middleware(async ({ context, next }) => {
  if (!context.session?.user) {
    throw new ORPCError("UNAUTHORIZED");
  }
  return next({
    context: {
      session: context.session,
    },
  });
});

export const protectedProcedure = publicProcedure.use(requireAuth);

// Error sanitization helper
export function sanitizeError(error: unknown): ORPCError<any, any> {
  if (error instanceof ORPCError) {
    return error;
  }
  
  if (error instanceof Error) {
    return new ORPCError("INTERNAL_SERVER_ERROR");
  }
  
  return new ORPCError("INTERNAL_SERVER_ERROR");
}
