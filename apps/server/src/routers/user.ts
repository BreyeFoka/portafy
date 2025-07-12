import { z } from "zod";
import { protectedProcedure } from "../lib/orpc";
import { db } from "../db";
import { userSubscription, user } from "../db/schema";
import { eq, and } from "drizzle-orm";

export const userRouter = {
  // Get current user profile
  profile: protectedProcedure.handler(async ({ context }) => {
    const [userData] = await db
      .select()
      .from(user)
      .where(eq(user.id, context.session.user.id));

    if (!userData) {
      throw new Error("User not found");
    }

    return userData;
  }),

  // Update user profile
  updateProfile: protectedProcedure
    .input(z.object({
      name: z.string().min(1).optional(),
      image: z.string().url().optional(),
    }))
    .handler(async ({ input, context }) => {
      const [updatedUser] = await db
        .update(user)
        .set({
          ...input,
          updatedAt: new Date(),
        })
        .where(eq(user.id, context.session.user.id))
        .returning();

      return updatedUser;
    }),

  // Get user subscription status
  subscription: protectedProcedure.handler(async ({ context }) => {
    const [subscription] = await db
      .select()
      .from(userSubscription)
      .where(eq(userSubscription.userId, context.session.user.id));

    // If no subscription exists, create a default free subscription
    if (!subscription) {
      const [newSubscription] = await db
        .insert(userSubscription)
        .values({
          userId: context.session.user.id,
          plan: "free",
          isActive: true,
        })
        .returning();

      return newSubscription;
    }

    return subscription;
  }),

  // Get user usage stats
  stats: protectedProcedure.handler(async ({ context }) => {
    // This would be implemented to show user's usage statistics
    // For now, return basic mock data
    return {
      resumesCreated: 0,
      coverLettersGenerated: 0,
      portfoliosCreated: 0,
      totalDownloads: 0,
      aiCreditsUsed: 0,
      aiCreditsRemaining: 100, // Based on subscription plan
    };
  }),
};
