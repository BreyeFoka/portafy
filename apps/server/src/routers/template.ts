import { z } from "zod";
import { protectedProcedure, publicProcedure } from "../lib/orpc";
import { db } from "../db";
import { template } from "../db/schema";
import { eq, and } from "drizzle-orm";

export const templateRouter = {
  // Get all available templates
  list: publicProcedure
    .input(z.object({
      type: z.enum(["resume", "portfolio"]).optional(),
      isPremium: z.boolean().optional(),
    }))
    .handler(async ({ input }) => {
      const conditions = [eq(template.isActive, true)];

      if (input.type) {
        conditions.push(eq(template.type, input.type));
      }

      if (input.isPremium !== undefined) {
        conditions.push(eq(template.isPremium, input.isPremium));
      }

      const templates = await db
        .select()
        .from(template)
        .where(and(...conditions));

      return templates;
    }),

  // Get a specific template
  get: publicProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input }) => {
      const [templateData] = await db
        .select()
        .from(template)
        .where(
          and(
            eq(template.id, input.id),
            eq(template.isActive, true)
          )
        );

      if (!templateData) {
        throw new Error("Template not found");
      }

      return templateData;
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
    .handler(async ({ input }) => {
      // TODO: Add admin role check
      const [newTemplate] = await db
        .insert(template)
        .values(input)
        .returning();

      return newTemplate;
    }),
};
