import { z } from "zod";
import { protectedProcedure, publicProcedure } from "../lib/orpc";
import { db } from "../db";
import { resume, resumeStatusEnum } from "../db/schema";
import { eq, and, desc } from "drizzle-orm";
import { 
  secureTitleSchema, 
  secureEmailSchema, 
  secureUrlSchema, 
  secureTextSchema, 
  securePhoneSchema,
  uuidSchema 
} from "../lib/validation";

// Enhanced input validation schemas with security considerations
const createResumeSchema = z.object({
  title: secureTitleSchema,
  templateId: z.string().min(1).max(50).default("basic"),
  personalInfo: z.object({
    firstName: z.string().min(1).max(50).transform(s => s.trim()),
    lastName: z.string().min(1).max(50).transform(s => s.trim()),
    email: secureEmailSchema,
    phone: securePhoneSchema,
    address: z.string().max(200).optional().transform(s => s?.trim()),
    website: secureUrlSchema.optional(),
    linkedin: secureUrlSchema.optional(),
  }).optional(),
});

const updateResumeSchema = z.object({
  id: uuidSchema,
  title: secureTitleSchema.optional(),
  status: z.enum(["draft", "completed", "archived"]).optional(),
  personalInfo: z.object({
    firstName: z.string().min(1).max(50).transform(s => s.trim()),
    lastName: z.string().min(1).max(50).transform(s => s.trim()),
    email: secureEmailSchema,
    phone: securePhoneSchema,
    address: z.string().max(200).optional().transform(s => s?.trim()),
    website: secureUrlSchema.optional(),
    linkedin: secureUrlSchema.optional(),
  }).optional(),
  summary: secureTextSchema.optional(),
  experience: z.array(z.object({
    company: z.string().min(1).max(100).transform(s => s.trim()),
    position: z.string().min(1).max(100).transform(s => s.trim()),
    startDate: z.string().max(10), // YYYY-MM-DD format
    endDate: z.string().max(10).optional(),
    description: secureTextSchema,
    isCurrent: z.boolean().default(false),
  })).max(20).optional(), // Limit to 20 experiences
  education: z.array(z.object({
    institution: z.string().min(1).max(100).transform(s => s.trim()),
    degree: z.string().min(1).max(100).transform(s => s.trim()),
    field: z.string().min(1).max(100).transform(s => s.trim()),
    graduationDate: z.string().max(10).optional(),
    gpa: z.string().max(10).optional(),
  })).max(10).optional(), // Limit to 10 education entries
  skills: z.array(z.object({
    category: z.string().min(1).max(50).transform(s => s.trim()),
    items: z.array(z.string().min(1).max(50).transform(s => s.trim())).max(20),
  })).max(10).optional(), // Limit categories and items
  projects: z.array(z.object({
    name: z.string().min(1).max(100).transform(s => s.trim()),
    description: secureTextSchema,
    technologies: z.array(z.string().min(1).max(30).transform(s => s.trim())).max(20),
    url: secureUrlSchema.optional(),
    github: secureUrlSchema.optional(),
  })).max(20).optional(), // Limit to 20 projects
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
    .input(z.object({ id: uuidSchema }))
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
        throw new Error("Resume not found or access denied");
      }

      return resumeData;
    }),

  // Create a new resume
  create: protectedProcedure
    .input(createResumeSchema)
    .handler(async ({ input, context }) => {
      // Additional security checks could go here
      // e.g., rate limiting, subscription limits, etc.
      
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
      
      // Verify ownership before update
      const [existingResume] = await db
        .select()
        .from(resume)
        .where(
          and(
            eq(resume.id, id),
            eq(resume.userId, context.session.user.id)
          )
        );

      if (!existingResume) {
        throw new Error("Resume not found or access denied");
      }
      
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
    .input(z.object({ id: uuidSchema }))
    .handler(async ({ input, context }) => {
      // Verify ownership before deletion
      const [existingResume] = await db
        .select()
        .from(resume)
        .where(
          and(
            eq(resume.id, input.id),
            eq(resume.userId, context.session.user.id)
          )
        );

      if (!existingResume) {
        throw new Error("Resume not found or access denied");
      }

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

      return { success: true, message: "Resume deleted successfully" };
    }),

  // Duplicate a resume
  duplicate: protectedProcedure
    .input(z.object({ id: uuidSchema }))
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
        throw new Error("Resume not found or access denied");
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
