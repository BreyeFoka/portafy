import { z } from "zod";
import { protectedProcedure } from "../lib/orpc";
import { db } from "../db";
import { userSubscription, user } from "../db/schema";
import { eq, and } from "drizzle-orm";
import { secureNameSchema, secureUrlSchema } from "../lib/validation";
import { optimizedQuery } from "../lib/database-optimizer";
import { sanitizeError } from "../lib/error-sanitizer";

export const userRouter = {
  // Get current user profile
  profile: protectedProcedure.handler(async ({ context }) => {
    try {
      const [userData] = await optimizedQuery(
        "user_profile_select",
        () => db
          .select({
            id: user.id,
            name: user.name,
            email: user.email,
            emailVerified: user.emailVerified,
            image: user.image,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
          })
          .from(user)
          .where(eq(user.id, (context.session?.user as any)?.id))
      );

      if (!userData) {
        throw new Error("User not found");
      }

      return userData;
    } catch (error) {
      throw sanitizeError(error, { 
        userId: (context.session?.user as any)?.id,
        endpoint: "user_profile"
      });
    }
  }),

  // Update user profile
  updateProfile: protectedProcedure
    .input(z.object({
      name: secureNameSchema.optional(),
      image: secureUrlSchema.optional(),
    }))
    .handler(async ({ input, context }) => {
      try {
        // Verify the user exists before updating
        const [existingUser] = await optimizedQuery(
          "user_existence_check",
          () => db
            .select()
            .from(user)
            .where(eq(user.id, (context.session?.user as any)?.id))
        );

        if (!existingUser) {
          throw new Error("User not found");
        }

        const [updatedUser] = await optimizedQuery(
          "user_profile_update",
          () => db
            .update(user)
            .set({
              ...input,
              updatedAt: new Date(),
            })
            .where(eq(user.id, (context.session?.user as any)?.id))
            .returning({
              id: user.id,
              name: user.name,
              email: user.email,
              emailVerified: user.emailVerified,
              image: user.image,
              createdAt: user.createdAt,
              updatedAt: user.updatedAt,
            })
        );

        if (!updatedUser) {
          throw new Error("Failed to update user profile");
        }

        return updatedUser;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "user_profile_update"
        });
      }
    }),

  // Get user subscription status
  subscription: protectedProcedure.handler(async ({ context }) => {
    try {
      const [subscription] = await optimizedQuery(
        "user_subscription_fetch",
        () => db
          .select()
          .from(userSubscription)
          .where(eq(userSubscription.userId, (context.session?.user as any)?.id))
      );

      // If no subscription exists, create a default free subscription
      if (!subscription) {
        const [newSubscription] = await optimizedQuery(
          "user_subscription_create",
          () => db
            .insert(userSubscription)
            .values({
              userId: (context.session?.user as any)?.id,
              plan: "free",
              isActive: true,
            })
            .returning()
        );

        return newSubscription;
      }

      return subscription;
    } catch (error) {
      throw sanitizeError(error, { 
        userId: (context.session?.user as any)?.id,
        endpoint: "user_subscription"
      });
    }
  }),

  // Get user usage stats
  stats: protectedProcedure.handler(async ({ context }) => {
    try {
      // For now, return basic stats - this would be enhanced with real queries
      return {
        resumesCreated: 0, // Would query resume table
        coverLettersGenerated: 0, // Would query cover_letter table
        portfoliosCreated: 0, // Would query portfolio table
        totalDownloads: 0, // Would query export_history table
        aiCreditsUsed: 0, // Would query ai_usage table
        aiCreditsRemaining: 100, // Based on subscription plan
      };
    } catch (error) {
      throw sanitizeError(error, { 
        userId: (context.session?.user as any)?.id,
        endpoint: "user_stats"
      });
    }
  }),

  // Delete user account (with proper cleanup)
  deleteAccount: protectedProcedure
    .input(z.object({
      confirmDeletion: z.literal(true).refine((val) => val === true, {
        message: "Account deletion must be confirmed"
      })
    }))
    .handler(async ({ input, context }) => {
      try {
        if (!input.confirmDeletion) {
          throw new Error("Account deletion must be confirmed");
        }

        // This would trigger cascade deletes for related data
        // due to foreign key constraints in the schema
        const [deletedUser] = await optimizedQuery(
          "user_account_delete",
          () => db
            .delete(user)
            .where(eq(user.id, (context.session?.user as any)?.id))
            .returning({ id: user.id })
        );

        if (!deletedUser) {
          throw new Error("Failed to delete account");
        }

        return { success: true, message: "Account deleted successfully" };
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "user_delete"
        });
      }
    }),
};
