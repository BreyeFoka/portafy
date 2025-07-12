import { z } from "zod";
import { protectedProcedure, publicProcedure } from "../lib/orpc";
import { db } from "../db";
import { resume, resumeStatusEnum } from "../db/schema";
import { eq, and, desc } from "drizzle-orm";

// Input validation schemas
const createResumeSchema = z.object({
  title: z.string().min(1, "Title is required"),
  templateId: z.string().default("basic"),
  personalInfo: z.object({
    firstName: z.string(),
    lastName: z.string(),
    email: z.string().email(),
    phone: z.string().optional(),
    address: z.string().optional(),
    website: z.string().url().optional(),
    linkedin: z.string().url().optional(),
  }).optional(),
});

const updateResumeSchema = z.object({
  id: z.string().uuid(),
  title: z.string().optional(),
  status: z.enum(["draft", "completed", "archived"]).optional(),
  personalInfo: z.object({
    firstName: z.string(),
    lastName: z.string(),
    email: z.string().email(),
    phone: z.string().optional(),
    address: z.string().optional(),
    website: z.string().url().optional(),
    linkedin: z.string().url().optional(),
  }).optional(),
  summary: z.string().optional(),
  experience: z.array(z.object({
    company: z.string(),
    position: z.string(),
    startDate: z.string(),
    endDate: z.string().optional(),
    description: z.string(),
    isCurrent: z.boolean().default(false),
  })).optional(),
  education: z.array(z.object({
    institution: z.string(),
    degree: z.string(),
    field: z.string(),
    graduationDate: z.string().optional(),
    gpa: z.string().optional(),
  })).optional(),
  skills: z.array(z.object({
    category: z.string(),
    items: z.array(z.string()),
  })).optional(),
  projects: z.array(z.object({
    name: z.string(),
    description: z.string(),
    technologies: z.array(z.string()),
    url: z.string().url().optional(),
    github: z.string().url().optional(),
  })).optional(),
});

export const resumeRouter = {
  // Get all resumes for current user
  list: protectedProcedure.handler(async ({ context }) => {
    const resumes = await db
      .select()
      .from(resume)
      .where(eq(resume.userId, context.session.user.id))
      .orderBy(desc(resume.updatedAt));
    
    return resumes;
  }),

  // Get a specific resume
  get: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .handler(async ({ input, context }) => {
      const [resumeData] = await db
        .select()
        .from(resume)
        .where(
          and(
            eq(resume.id, input.id),
            eq(resume.userId, context.session.user.id)
          )
        );

      if (!resumeData) {
        throw new Error("Resume not found");
      }

      return resumeData;
    }),

  // Create a new resume
  create: protectedProcedure
    .input(createResumeSchema)
    .handler(async ({ input, context }) => {
      const [newResume] = await db
        .insert(resume)
        .values({
          ...input,
          userId: context.session.user.id,
          personalInfo: input.personalInfo,
        })
        .returning();

      return newResume;
    }),

  // Update an existing resume
  update: protectedProcedure
    .input(updateResumeSchema)
    .handler(async ({ input, context }) => {
      const { id, ...updateData } = input;
      
      const [updatedResume] = await db
        .update(resume)
        .set({
          ...updateData,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(resume.id, id),
            eq(resume.userId, context.session.user.id)
          )
        )
        .returning();

      if (!updatedResume) {
        throw new Error("Resume not found or unauthorized");
      }

      return updatedResume;
    }),

  // Delete a resume
  delete: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .handler(async ({ input, context }) => {
      const [deletedResume] = await db
        .delete(resume)
        .where(
          and(
            eq(resume.id, input.id),
            eq(resume.userId, context.session.user.id)
          )
        )
        .returning();

      if (!deletedResume) {
        throw new Error("Resume not found or unauthorized");
      }

      return { success: true };
    }),

  // Duplicate a resume
  duplicate: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .handler(async ({ input, context }) => {
      const [originalResume] = await db
        .select()
        .from(resume)
        .where(
          and(
            eq(resume.id, input.id),
            eq(resume.userId, context.session.user.id)
          )
        );

      if (!originalResume) {
        throw new Error("Resume not found");
      }

      const [duplicatedResume] = await db
        .insert(resume)
        .values({
          ...originalResume,
          id: undefined, // Let the database generate a new ID
          title: `${originalResume.title} (Copy)`,
          status: "draft",
          downloadCount: 0,
          lastExportedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        .returning();

      return duplicatedResume;
    }),
};
