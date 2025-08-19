import { z } from "zod";
import { protectedProcedure, publicProcedure } from "../lib/orpc";
import { db } from "../db";
import { coverLetter, resume } from "../db/schema";
import { eq, and, desc, count } from "drizzle-orm";
import { 
  secureTitleSchema, 
  secureTextSchema, 
  uuidSchema 
} from "../lib/validation";
import { optimizedQuery } from "../lib/database-optimizer";
import { sanitizeError } from "../lib/error-sanitizer";

// Enhanced input validation schemas with security considerations
const createCoverLetterSchema = z.object({
  title: secureTitleSchema,
  resumeId: uuidSchema.optional(),
  company: z.string().min(1).max(100).transform(s => s.trim()),
  position: z.string().min(1).max(100).transform(s => s.trim()),
  jobDescription: secureTextSchema.optional(),
  content: secureTextSchema.optional(),
  aiGenerated: z.boolean().default(false),
  aiPrompt: secureTextSchema.optional(),
});

const updateCoverLetterSchema = z.object({
  id: uuidSchema,
  title: secureTitleSchema.optional(),
  company: z.string().min(1).max(100).transform(s => s.trim()).optional(),
  position: z.string().min(1).max(100).transform(s => s.trim()).optional(),
  jobDescription: secureTextSchema.optional(),
  content: secureTextSchema.optional(),
  status: z.enum(["draft", "completed", "archived"]).optional(),
  customizations: z.record(z.string(), z.any()).optional(),
});

const generateCoverLetterSchema = z.object({
  resumeId: uuidSchema,
  company: z.string().min(1).max(100).transform(s => s.trim()),
  position: z.string().min(1).max(100).transform(s => s.trim()),
  jobDescription: secureTextSchema,
  tone: z.enum(["professional", "friendly", "confident", "enthusiastic"]).default("professional"),
  length: z.enum(["short", "medium", "long"]).default("medium"),
});

export const coverLetterRouter = {
  // Get all cover letters for current user
  list: protectedProcedure
    .input(z.object({
      status: z.enum(["draft", "completed", "archived"]).optional(),
      limit: z.number().min(1).max(50).default(20),
      offset: z.number().min(0).default(0),
    }))
    .handler(async ({ input, context }) => {
      try {
        const { status, limit, offset } = input;
        const userId = (context.session?.user as any)?.id;

        // Build query conditions
        const conditions = [eq(coverLetter.userId, userId)];
        if (status) {
          conditions.push(eq(coverLetter.status, status));
        }

        const coverLetters = await optimizedQuery(
          "cover_letter_list",
          () => db
            .select({
              id: coverLetter.id,
              title: coverLetter.title,
              company: coverLetter.company,
              position: coverLetter.position,
              status: coverLetter.status,
              aiGenerated: coverLetter.aiGenerated,
              downloadCount: coverLetter.downloadCount,
              lastExportedAt: coverLetter.lastExportedAt,
              createdAt: coverLetter.createdAt,
              updatedAt: coverLetter.updatedAt,
            })
            .from(coverLetter)
            .where(and(...conditions))
            .orderBy(desc(coverLetter.updatedAt))
            .limit(limit)
            .offset(offset)
        );

        // Get total count for pagination
        const [totalResult] = await optimizedQuery(
          "cover_letter_count",
          () => db
            .select({ count: count() })
            .from(coverLetter)
            .where(and(...conditions))
        );

        return {
          coverLetters,
          total: totalResult.count,
          hasMore: totalResult.count > offset + limit,
        };
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "cover_letter_list"
        });
      }
    }),

  // Get a specific cover letter
  get: protectedProcedure
    .input(z.object({ id: uuidSchema }))
    .handler(async ({ input, context }) => {
      try {
        const [coverLetterData] = await optimizedQuery(
          "cover_letter_get",
          () => db
            .select()
            .from(coverLetter)
            .where(
              and(
                eq(coverLetter.id, input.id),
                eq(coverLetter.userId, (context.session?.user as any)?.id)
              )
            )
        );

        if (!coverLetterData) {
          throw new Error("Cover letter not found or access denied");
        }

        return coverLetterData;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "cover_letter_get"
        });
      }
    }),

  // Create a new cover letter
  create: protectedProcedure
    .input(createCoverLetterSchema)
    .handler(async ({ input, context }) => {
      try {
        const userId = (context.session?.user as any)?.id;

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

        const [newCoverLetter] = await optimizedQuery(
          "cover_letter_create",
          () => db
            .insert(coverLetter)
            .values({
              ...input,
              userId,
            })
            .returning()
        );

        return newCoverLetter;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "cover_letter_create"
        });
      }
    }),

  // Update an existing cover letter
  update: protectedProcedure
    .input(updateCoverLetterSchema)
    .handler(async ({ input, context }) => {
      try {
        const { id, ...updateData } = input;
        const userId = (context.session?.user as any)?.id;
        
        // Verify ownership before update
        const [existingCoverLetter] = await optimizedQuery(
          "cover_letter_existence_check",
          () => db
            .select()
            .from(coverLetter)
            .where(
              and(
                eq(coverLetter.id, id),
                eq(coverLetter.userId, userId)
              )
            )
        );

        if (!existingCoverLetter) {
          throw new Error("Cover letter not found or access denied");
        }
        
        const [updatedCoverLetter] = await optimizedQuery(
          "cover_letter_update",
          () => db
            .update(coverLetter)
            .set({
              ...updateData,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(coverLetter.id, id),
                eq(coverLetter.userId, userId)
              )
            )
            .returning()
        );

        if (!updatedCoverLetter) {
          throw new Error("Cover letter not found or unauthorized");
        }

        return updatedCoverLetter;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "cover_letter_update"
        });
      }
    }),

  // Delete a cover letter
  delete: protectedProcedure
    .input(z.object({ id: uuidSchema }))
    .handler(async ({ input, context }) => {
      try {
        const userId = (context.session?.user as any)?.id;

        // Verify ownership before deletion
        const [existingCoverLetter] = await optimizedQuery(
          "cover_letter_delete_check",
          () => db
            .select()
            .from(coverLetter)
            .where(
              and(
                eq(coverLetter.id, input.id),
                eq(coverLetter.userId, userId)
              )
            )
        );

        if (!existingCoverLetter) {
          throw new Error("Cover letter not found or access denied");
        }

        const [deletedCoverLetter] = await optimizedQuery(
          "cover_letter_delete",
          () => db
            .delete(coverLetter)
            .where(
              and(
                eq(coverLetter.id, input.id),
                eq(coverLetter.userId, userId)
              )
            )
            .returning()
        );

        if (!deletedCoverLetter) {
          throw new Error("Cover letter not found or unauthorized");
        }

        return { success: true, message: "Cover letter deleted successfully" };
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "cover_letter_delete"
        });
      }
    }),

  // Duplicate a cover letter
  duplicate: protectedProcedure
    .input(z.object({ id: uuidSchema }))
    .handler(async ({ input, context }) => {
      try {
        const userId = (context.session?.user as any)?.id;

        const [originalCoverLetter] = await optimizedQuery(
          "cover_letter_duplicate_fetch",
          () => db
            .select()
            .from(coverLetter)
            .where(
              and(
                eq(coverLetter.id, input.id),
                eq(coverLetter.userId, userId)
              )
            )
        );

        if (!originalCoverLetter) {
          throw new Error("Cover letter not found or access denied");
        }

        const [duplicatedCoverLetter] = await optimizedQuery(
          "cover_letter_duplicate_create",
          () => db
            .insert(coverLetter)
            .values({
              ...originalCoverLetter,
              id: undefined, // Let the database generate a new ID
              title: `${originalCoverLetter.title} (Copy)`,
              status: "draft",
              downloadCount: 0,
              lastExportedAt: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            })
            .returning()
        );

        return duplicatedCoverLetter;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "cover_letter_duplicate"
        });
      }
    }),

  // Generate AI-powered cover letter (Premium feature)
  generateAI: protectedProcedure
    .input(generateCoverLetterSchema)
    .handler(async ({ input, context }) => {
      try {
        const userId = (context.session?.user as any)?.id;

        // Verify resume ownership
        const [resumeData] = await optimizedQuery(
          "resume_for_cover_letter",
          () => db
            .select()
            .from(resume)
            .where(
              and(
                eq(resume.id, input.resumeId),
                eq(resume.userId, userId)
              )
            )
        );

        if (!resumeData) {
          throw new Error("Resume not found or access denied");
        }

        // TODO: Check user subscription for AI features
        // This would check if user has Pro/Premium plan

        // Prepare AI prompt based on resume data and job description
        const aiPrompt = `Generate a professional cover letter for:
        
Position: ${input.position} at ${input.company}
Tone: ${input.tone}
Length: ${input.length}

Job Description:
${input.jobDescription}

Resume Summary:
${resumeData.summary || 'Professional with relevant experience'}

Experience:
${JSON.stringify(resumeData.experience || [])}

Skills:
${JSON.stringify(resumeData.skills || [])}

Please generate a compelling cover letter that highlights relevant experience and skills from the resume that match the job requirements.`;

        // TODO: Integrate with AI service (Gemini/OpenAI)
        // For now, we'll create a placeholder response
        const personalInfo = resumeData.personalInfo as any;
        const aiGeneratedContent = `Dear Hiring Manager,

I am writing to express my strong interest in the ${input.position} position at ${input.company}. With my background and skills outlined in my resume, I am confident that I would be a valuable addition to your team.

[AI-generated content would be inserted here based on the job description and resume data]

Thank you for considering my application. I look forward to the opportunity to discuss how my skills and experience can contribute to ${input.company}'s success.

Best regards,
${personalInfo?.firstName || 'Your Name'} ${personalInfo?.lastName || ''}`;

        // Create the cover letter with AI-generated content
        const [newCoverLetter] = await optimizedQuery(
          "ai_cover_letter_create",
          () => db
            .insert(coverLetter)
            .values({
              userId,
              resumeId: input.resumeId,
              title: `Cover Letter - ${input.position} at ${input.company}`,
              company: input.company,
              position: input.position,
              jobDescription: input.jobDescription,
              content: aiGeneratedContent,
              aiGenerated: true,
              aiPrompt,
              status: "draft",
            })
            .returning()
        );

        // TODO: Log AI usage for billing/analytics
        // await logAIUsage(userId, 'cover_letter_generation', tokensUsed, cost);

        return newCoverLetter;
      } catch (error) {
        throw sanitizeError(error, { 
          userId: (context.session?.user as any)?.id,
          endpoint: "cover_letter_generate_ai"
        });
      }
    }),

  // Get cover letter statistics
  stats: protectedProcedure.handler(async ({ context }) => {
    try {
      const userId = (context.session?.user as any)?.id;

      const [stats] = await optimizedQuery(
        "cover_letter_stats",
        () => db
          .select({
            total: count(),
          })
          .from(coverLetter)
          .where(eq(coverLetter.userId, userId))
      );

      const [draftCount] = await optimizedQuery(
        "cover_letter_draft_count",
        () => db
          .select({ count: count() })
          .from(coverLetter)
          .where(
            and(
              eq(coverLetter.userId, userId),
              eq(coverLetter.status, "draft")
            )
          )
      );

      const [completedCount] = await optimizedQuery(
        "cover_letter_completed_count",
        () => db
          .select({ count: count() })
          .from(coverLetter)
          .where(
            and(
              eq(coverLetter.userId, userId),
              eq(coverLetter.status, "completed")
            )
          )
      );

      const [aiGeneratedCount] = await optimizedQuery(
        "cover_letter_ai_count",
        () => db
          .select({ count: count() })
          .from(coverLetter)
          .where(
            and(
              eq(coverLetter.userId, userId),
              eq(coverLetter.aiGenerated, true)
            )
          )
      );

      return {
        totalCoverLetters: stats.total || 0,
        draftCoverLetters: draftCount.count || 0,
        completedCoverLetters: completedCount.count || 0,
        aiGeneratedCoverLetters: aiGeneratedCount.count || 0,
      };
    } catch (error) {
      throw sanitizeError(error, { 
        userId: (context.session?.user as any)?.id,
        endpoint: "cover_letter_stats"
      });
    }
  }),
};
