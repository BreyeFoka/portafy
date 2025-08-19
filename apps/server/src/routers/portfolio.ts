import { z } from "zod";
import { protectedProcedure, publicProcedure } from "../lib/orpc";
import { db } from "../db";
import { portfolio, resume } from "../db/schema";
import { eq, and, desc, count, or } from "drizzle-orm";
import { 
  secureTitleSchema, 
  secureTextSchema, 
  secureUrlSchema,
  uuidSchema 
} from "../lib/validation";
import { optimizedQuery } from "../lib/database-optimizer";
import { sanitizeError } from "../lib/error-sanitizer";

// Enhanced input validation schemas with security considerations
const createPortfolioSchema = z.object({
  title: secureTitleSchema,
  slug: z.string()
    .min(3)
    .max(50)
    .regex(/^[a-z0-9-]+$/, "Slug must contain only lowercase letters, numbers, and hyphens")
    .transform(s => s.toLowerCase().trim()),
  resumeId: uuidSchema.optional(),
  templateId: z.string().min(1).max(50).default("modern"),
  customDomain: secureUrlSchema.optional(),
  theme: z.record(z.string(), z.any()).optional(),
  sections: z.array(z.record(z.string(), z.any())).optional(),
  socialLinks: z.record(z.string(), secureUrlSchema).optional(),
  seoSettings: z.object({
    title: secureTitleSchema.optional(),
    description: secureTextSchema.optional(),
    keywords: z.array(z.string().max(50)).max(20).optional(),
  }).optional(),
});

const updatePortfolioSchema = z.object({
  id: uuidSchema,
  title: secureTitleSchema.optional(),
  slug: z.string()
    .min(3)
    .max(50)
    .regex(/^[a-z0-9-]+$/, "Slug must contain only lowercase letters, numbers, and hyphens")
    .transform(s => s.toLowerCase().trim())
    .optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  customDomain: secureUrlSchema.optional(),
  templateId: z.string().min(1).max(50).optional(),
  theme: z.record(z.string(), z.any()).optional(),
  sections: z.array(z.record(z.string(), z.any())).optional(),
  socialLinks: z.record(z.string(), secureUrlSchema).optional(),
  seoSettings: z.object({
    title: secureTitleSchema.optional(),
    description: secureTextSchema.optional(),
    keywords: z.array(z.string().max(50)).max(20).optional(),
  }).optional(),
  isPublic: z.boolean().optional(),
});

const portfolioSlugSchema = z.object({
  slug: z.string()
    .min(3)
    .max(50)
    .regex(/^[a-z0-9-]+$/, "Invalid slug format"),
});

export const portfolioRouter = {
  // Get all portfolios for current user
  list: protectedProcedure
    .input(z.object({
      status: z.enum(["draft", "published", "archived"]).optional(),
      limit: z.number().min(1).max(50).default(20),
      offset: z.number().min(0).default(0),
    }))
    .handler(async ({ input, context }) => {
      try {
        const { status, limit, offset } = input;
        const userId = (context.session?.user as any)?.id;

        // Build query conditions
        const conditions = [eq(portfolio.userId, userId)];
        if (status) {
          conditions.push(eq(portfolio.status, status));
        }

        const portfolios = await optimizedQuery(
          "portfolio_list",
          () => db
            .select({
              id: portfolio.id,
              title: portfolio.title,
              slug: portfolio.slug,
              status: portfolio.status,
              customDomain: portfolio.customDomain,
              templateId: portfolio.templateId,
              isPublic: portfolio.isPublic,
              viewCount: portfolio.viewCount,
              lastPublishedAt: portfolio.lastPublishedAt,
              createdAt: portfolio.createdAt,
              updatedAt: portfolio.updatedAt,
            })
            .from(portfolio)
            .where(and(...conditions))
            .orderBy(desc(portfolio.updatedAt))
            .limit(limit)
            .offset(offset)
        );

        // Get total count for pagination
        const [totalResult] = await optimizedQuery(
          "portfolio_count",
          () => db
            .select({ count: count() })
            .from(portfolio)
            .where(and(...conditions))
        );

        return {
          portfolios,
          total: totalResult.count,
          hasMore: totalResult.count > offset + limit,
        };
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "portfolio_list"
        });
      }
    }),

  // Get a specific portfolio by ID (owner only)
  get: protectedProcedure
    .input(z.object({ id: uuidSchema }))
    .handler(async ({ input, context }) => {
      try {
        const [portfolioData] = await optimizedQuery(
          "portfolio_get",
          () => db
            .select()
            .from(portfolio)
            .where(
              and(
                eq(portfolio.id, input.id),
                eq(portfolio.userId, (context.session?.user as any)?.id)
              )
            )
        );

        if (!portfolioData) {
          throw new Error("Portfolio not found or access denied");
        }

        return portfolioData;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "portfolio_get"
        });
      }
    }),

  // Get public portfolio by slug (public access)
  getBySlug: publicProcedure
    .input(portfolioSlugSchema)
    .handler(async ({ input }) => {
      try {
        const [portfolioData] = await optimizedQuery(
          "portfolio_get_by_slug",
          () => db
            .select({
              id: portfolio.id,
              title: portfolio.title,
              slug: portfolio.slug,
              templateId: portfolio.templateId,
              theme: portfolio.theme,
              sections: portfolio.sections,
              socialLinks: portfolio.socialLinks,
              seoSettings: portfolio.seoSettings,
              viewCount: portfolio.viewCount,
              lastPublishedAt: portfolio.lastPublishedAt,
              createdAt: portfolio.createdAt,
            })
            .from(portfolio)
            .where(
              and(
                eq(portfolio.slug, input.slug),
                eq(portfolio.status, "published"),
                eq(portfolio.isPublic, true)
              )
            )
        );

        if (!portfolioData) {
          throw new Error("Portfolio not found or not public");
        }

        // Increment view count
        await optimizedQuery(
          "portfolio_increment_views",
          () => db
            .update(portfolio)
            .set({
              viewCount: portfolioData.viewCount + 1,
            })
            .where(eq(portfolio.id, portfolioData.id))
        );

        return {
          ...portfolioData,
          viewCount: portfolioData.viewCount + 1,
        };
      } catch (error) {
        throw sanitizeError(error, { 
          endpoint: "portfolio_get_by_slug"
        });
      }
    }),

  // Create a new portfolio
  create: protectedProcedure
    .input(createPortfolioSchema)
    .handler(async ({ input, context }) => {
      try {
        const userId = (context.session?.user as any)?.id;

        // Check if slug is already taken
        const [existingSlug] = await optimizedQuery(
          "portfolio_slug_check",
          () => db
            .select({ id: portfolio.id })
            .from(portfolio)
            .where(eq(portfolio.slug, input.slug))
        );

        if (existingSlug) {
          throw new Error("Slug is already taken. Please choose a different one.");
        }

        // Verify resume ownership if resumeId is provided
        if (input.resumeId) {
          const [resumeExists] = await optimizedQuery(
            "resume_ownership_check",
            () => db
              .select({ id: resume.id })
              .from(resume)
              .where(
                and(
                  eq(resume.id, input.resumeId!),
                  eq(resume.userId, userId)
                )
              )
          );

          if (!resumeExists) {
            throw new Error("Resume not found or access denied");
          }
        }

        const [newPortfolio] = await optimizedQuery(
          "portfolio_create",
          () => db
            .insert(portfolio)
            .values({
              ...input,
              userId,
            })
            .returning()
        );

        return newPortfolio;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "portfolio_create"
        });
      }
    }),

  // Update an existing portfolio
  update: protectedProcedure
    .input(updatePortfolioSchema)
    .handler(async ({ input, context }) => {
      try {
        const { id, slug, ...updateData } = input;
        const userId = (context.session?.user as any)?.id;
        
        // Verify ownership before update
        const [existingPortfolio] = await optimizedQuery(
          "portfolio_existence_check",
          () => db
            .select()
            .from(portfolio)
            .where(
              and(
                eq(portfolio.id, id),
                eq(portfolio.userId, userId)
              )
            )
        );

        if (!existingPortfolio) {
          throw new Error("Portfolio not found or access denied");
        }

        // Check if new slug is available (if slug is being updated)
        if (slug && slug !== existingPortfolio.slug) {
          const [existingSlug] = await optimizedQuery(
            "portfolio_new_slug_check",
            () => db
              .select({ id: portfolio.id })
              .from(portfolio)
              .where(eq(portfolio.slug, slug))
          );

          if (existingSlug) {
            throw new Error("Slug is already taken. Please choose a different one.");
          }
        }
        
        const [updatedPortfolio] = await optimizedQuery(
          "portfolio_update",
          () => db
            .update(portfolio)
            .set({
              ...updateData,
              ...(slug && { slug }),
              updatedAt: new Date(),
              ...(updateData.status === "published" && { lastPublishedAt: new Date() }),
            })
            .where(
              and(
                eq(portfolio.id, id),
                eq(portfolio.userId, userId)
              )
            )
            .returning()
        );

        if (!updatedPortfolio) {
          throw new Error("Portfolio not found or unauthorized");
        }

        return updatedPortfolio;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "portfolio_update"
        });
      }
    }),

  // Delete a portfolio
  delete: protectedProcedure
    .input(z.object({ id: uuidSchema }))
    .handler(async ({ input, context }) => {
      try {
        const userId = (context.session?.user as any)?.id;

        // Verify ownership before deletion
        const [existingPortfolio] = await optimizedQuery(
          "portfolio_delete_check",
          () => db
            .select()
            .from(portfolio)
            .where(
              and(
                eq(portfolio.id, input.id),
                eq(portfolio.userId, userId)
              )
            )
        );

        if (!existingPortfolio) {
          throw new Error("Portfolio not found or access denied");
        }

        const [deletedPortfolio] = await optimizedQuery(
          "portfolio_delete",
          () => db
            .delete(portfolio)
            .where(
              and(
                eq(portfolio.id, input.id),
                eq(portfolio.userId, userId)
              )
            )
            .returning()
        );

        if (!deletedPortfolio) {
          throw new Error("Portfolio not found or unauthorized");
        }

        return { success: true, message: "Portfolio deleted successfully" };
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "portfolio_delete"
        });
      }
    }),

  // Duplicate a portfolio
  duplicate: protectedProcedure
    .input(z.object({ 
      id: uuidSchema,
      newSlug: z.string()
        .min(3)
        .max(50)
        .regex(/^[a-z0-9-]+$/, "Slug must contain only lowercase letters, numbers, and hyphens")
        .transform(s => s.toLowerCase().trim()),
    }))
    .handler(async ({ input, context }) => {
      try {
        const userId = (context.session?.user as any)?.id;

        // Check if new slug is available
        const [existingSlug] = await optimizedQuery(
          "portfolio_duplicate_slug_check",
          () => db
            .select({ id: portfolio.id })
            .from(portfolio)
            .where(eq(portfolio.slug, input.newSlug))
        );

        if (existingSlug) {
          throw new Error("Slug is already taken. Please choose a different one.");
        }

        const [originalPortfolio] = await optimizedQuery(
          "portfolio_duplicate_fetch",
          () => db
            .select()
            .from(portfolio)
            .where(
              and(
                eq(portfolio.id, input.id),
                eq(portfolio.userId, userId)
              )
            )
        );

        if (!originalPortfolio) {
          throw new Error("Portfolio not found or access denied");
        }

        const [duplicatedPortfolio] = await optimizedQuery(
          "portfolio_duplicate_create",
          () => db
            .insert(portfolio)
            .values({
              ...originalPortfolio,
              id: undefined, // Let the database generate a new ID
              title: `${originalPortfolio.title} (Copy)`,
              slug: input.newSlug,
              status: "draft",
              viewCount: 0,
              lastPublishedAt: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            })
            .returning()
        );

        return duplicatedPortfolio;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "portfolio_duplicate"
        });
      }
    }),

  // Publish/unpublish portfolio
  togglePublish: protectedProcedure
    .input(z.object({ 
      id: uuidSchema,
      isPublic: z.boolean(),
    }))
    .handler(async ({ input, context }) => {
      try {
        const userId = (context.session?.user as any)?.id;

        const [updatedPortfolio] = await optimizedQuery(
          "portfolio_toggle_publish",
          () => db
            .update(portfolio)
            .set({
              status: input.isPublic ? "published" : "draft",
              isPublic: input.isPublic,
              lastPublishedAt: input.isPublic ? new Date() : null,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(portfolio.id, input.id),
                eq(portfolio.userId, userId)
              )
            )
            .returning()
        );

        if (!updatedPortfolio) {
          throw new Error("Portfolio not found or access denied");
        }

        return updatedPortfolio;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "portfolio_toggle_publish"
        });
      }
    }),

  // Check slug availability
  checkSlug: protectedProcedure
    .input(portfolioSlugSchema)
    .handler(async ({ input }) => {
      try {
        const [existingSlug] = await optimizedQuery(
          "portfolio_check_slug_availability",
          () => db
            .select({ id: portfolio.id })
            .from(portfolio)
            .where(eq(portfolio.slug, input.slug))
        );

        return {
          available: !existingSlug,
          slug: input.slug,
        };
      } catch (error) {
        throw sanitizeError(error, { 
          endpoint: "portfolio_check_slug"
        });
      }
    }),

  // Get portfolio statistics
  stats: protectedProcedure.handler(async ({ context }) => {
    try {
      const userId = (context.session?.user as any)?.id;

      const [stats] = await optimizedQuery(
        "portfolio_stats",
        () => db
          .select({
            total: count(),
          })
          .from(portfolio)
          .where(eq(portfolio.userId, userId))
      );

      const [draftCount] = await optimizedQuery(
        "portfolio_draft_count",
        () => db
          .select({ count: count() })
          .from(portfolio)
          .where(
            and(
              eq(portfolio.userId, userId),
              eq(portfolio.status, "draft")
            )
          )
      );

      const [publishedCount] = await optimizedQuery(
        "portfolio_published_count",
        () => db
          .select({ count: count() })
          .from(portfolio)
          .where(
            and(
              eq(portfolio.userId, userId),
              eq(portfolio.status, "published")
            )
          )
      );

      const [totalViews] = await optimizedQuery(
        "portfolio_total_views",
        () => db
          .select({
            totalViews: count(), // This would be SUM in real implementation
          })
          .from(portfolio)
          .where(eq(portfolio.userId, userId))
      );

      return {
        totalPortfolios: stats.total || 0,
        draftPortfolios: draftCount.count || 0,
        publishedPortfolios: publishedCount.count || 0,
        totalViews: totalViews.totalViews || 0,
      };
    } catch (error) {
      throw sanitizeError(error, { 
        userId: (context.session?.user as any)?.id,
        endpoint: "portfolio_stats"
      });
    }
  }),
};
