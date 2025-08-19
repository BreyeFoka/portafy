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
import { optimizedQuery } from "../lib/database-optimizer";
import { sanitizeError } from "../lib/error-sanitizer";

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
    try {
      const resumes = await optimizedQuery(
        "resume_list",
        () => db
          .select()
          .from(resume)
          .where(eq(resume.userId, (context.session?.user as any)?.id))
          .orderBy(desc(resume.updatedAt))
      );
      
      return resumes;
    } catch (error) {
      throw sanitizeError(error, { 
        userId: (context.session?.user as any)?.id,
        endpoint: "resume_list"
      });
    }
  }),

  // Get a specific resume
  get: protectedProcedure
    .input(z.object({ id: uuidSchema }))
    .handler(async ({ input, context }) => {
      try {
        const [resumeData] = await optimizedQuery(
          "resume_get",
          () => db
            .select()
            .from(resume)
            .where(
              and(
                eq(resume.id, input.id),
                eq(resume.userId, (context.session?.user as any)?.id)
              )
            )
        );

        if (!resumeData) {
          throw new Error("Resume not found or access denied");
        }

        return resumeData;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "resume_get"
        });
      }
    }),

  // Create a new resume
  create: protectedProcedure
    .input(createResumeSchema)
    .handler(async ({ input, context }) => {
      try {
        // Additional security checks could go here
        // e.g., rate limiting, subscription limits, etc.
        
        const [newResume] = await optimizedQuery(
          "resume_create",
          () => db
            .insert(resume)
            .values({
              ...input,
              userId: (context.session?.user as any)?.id,
              personalInfo: input.personalInfo,
            })
            .returning()
        );

        return newResume;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "resume_create"
        });
      }
    }),

  // Update an existing resume
  update: protectedProcedure
    .input(updateResumeSchema)
    .handler(async ({ input, context }) => {
      try {
        const { id, ...updateData } = input;
        
        // Verify ownership before update
        const [existingResume] = await optimizedQuery(
          "resume_existence_check",
          () => db
            .select()
            .from(resume)
            .where(
              and(
                eq(resume.id, id),
                eq(resume.userId, (context.session?.user as any)?.id)
              )
            )
        );

        if (!existingResume) {
          throw new Error("Resume not found or access denied");
        }
        
        const [updatedResume] = await optimizedQuery(
          "resume_update",
          () => db
            .update(resume)
            .set({
              ...updateData,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(resume.id, id),
                eq(resume.userId, (context.session?.user as any)?.id)
              )
            )
            .returning()
        );

        if (!updatedResume) {
          throw new Error("Resume not found or unauthorized");
        }

        return updatedResume;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "resume_update"
        });
      }
    }),

  // Delete a resume
  delete: protectedProcedure
    .input(z.object({ id: uuidSchema }))
    .handler(async ({ input, context }) => {
      try {
        // Verify ownership before deletion
        const [existingResume] = await optimizedQuery(
          "resume_delete_check",
          () => db
            .select()
            .from(resume)
            .where(
              and(
                eq(resume.id, input.id),
                eq(resume.userId, (context.session?.user as any)?.id)
              )
            )
        );

        if (!existingResume) {
          throw new Error("Resume not found or access denied");
        }

        const [deletedResume] = await optimizedQuery(
          "resume_delete",
          () => db
            .delete(resume)
            .where(
              and(
                eq(resume.id, input.id),
                eq(resume.userId, (context.session?.user as any)?.id)
              )
            )
            .returning()
        );

        if (!deletedResume) {
          throw new Error("Resume not found or unauthorized");
        }

        return { success: true, message: "Resume deleted successfully" };
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "resume_delete"
        });
      }
    }),

  // Duplicate a resume
  duplicate: protectedProcedure
    .input(z.object({ id: uuidSchema }))
    .handler(async ({ input, context }) => {
      try {
        const [originalResume] = await optimizedQuery(
          "resume_duplicate_fetch",
          () => db
            .select()
            .from(resume)
            .where(
              and(
                eq(resume.id, input.id),
                eq(resume.userId, (context.session?.user as any)?.id)
              )
            )
        );

        if (!originalResume) {
          throw new Error("Resume not found or access denied");
        }

        const [duplicatedResume] = await optimizedQuery(
          "resume_duplicate_create",
          () => db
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
            .returning()
        );

        return duplicatedResume;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "resume_duplicate"
        });
      }
    }),
};
