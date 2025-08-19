import { z } from "zod";
import { protectedProcedure, publicProcedure } from "../lib/orpc";
import { db } from "../db";
import { template } from "../db/schema";
import { eq, and } from "drizzle-orm";
import { optimizedQuery } from "../lib/database-optimizer";
import { sanitizeError } from "../lib/error-sanitizer";

export const templateRouter = {
  // Get all available templates
  list: publicProcedure
    .input(z.object({
      type: z.enum(["resume", "portfolio"]).optional(),
      isPremium: z.boolean().optional(),
    }))
    .handler(async ({ input }) => {
      try {
        const conditions = [eq(template.isActive, true)];

        if (input.type) {
          conditions.push(eq(template.type, input.type));
        }

        if (input.isPremium !== undefined) {
          conditions.push(eq(template.isPremium, input.isPremium));
        }

        const templates = await optimizedQuery(
          "template_list",
          () => db
            .select()
            .from(template)
            .where(and(...conditions))
        );

        return templates;
      } catch (error) {
        throw sanitizeError(error);
      }
    }),

  // Get a specific template
  get: publicProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input }) => {
      try {
        const [templateData] = await optimizedQuery(
          "template_get",
          () => db
            .select()
            .from(template)
            .where(
              and(
                eq(template.id, input.id),
                eq(template.isActive, true)
              )
            )
        );

        if (!templateData) {
          throw new Error("Template not found");
        }

        return templateData;
      } catch (error) {
        throw sanitizeError(error);
      }
    }),

  // Create a new template (admin only - for future use)
  create: protectedProcedure
    .input(z.object({
      id: z.string(),
      name: z.string(),
      description: z.string().optional(),
      type: z.enum(["resume", "portfolio"]),
      category: z.string().optional(),
      isPremium: z.boolean().default(false),
      previewImage: z.string().url().optional(),
      configSchema: z.any().optional(),
    }))
    .handler(async ({ input, context }) => {
      try {
        // TODO: Add admin role check
        const [newTemplate] = await optimizedQuery(
          "template_create",
          () => db
            .insert(template)
            .values(input)
            .returning()
        );

        return newTemplate;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "template_create"
        });
      }
    }),
};
