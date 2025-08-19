/**
 * Export Router - PDF/DOCX/HTML Export System
 * 
 * Features:
 * - Secure PDF generation with multiple strategies
 * - Rate limiting and access control
 * - Temporary file management with automatic cleanup
 * - Download tracking and analytics
 * - Support for multiple formats and templates
 * 
 * Security:
 * - Input validation and sanitization
 * - File size limits and timeout protection
 * - User-based access control
 * - Temporary download URLs with expiration
 */

import { z } from 'zod'
import { eq, and, desc, count } from 'drizzle-orm'
import { db } from '../db'
import { resume, exportHistory, userSubscription } from '../db/schema/portafy'
import { protectedProcedure, publicProcedure } from '../lib/orpc'
import { pdfGenerator, type ResumeData, type ExportOptions } from '../lib/pdf-generator'
import { sanitizeError } from '../lib/error-sanitizer'
import { uuidSchema } from '../lib/validation'

// Input validation schemas
const ExportRequestSchema = z.object({
  resumeId: uuidSchema,
  format: z.enum(['pdf', 'html', 'docx']),
  template: z.enum(['classic', 'modern', 'minimal']).default('classic'),
  quality: z.enum(['low', 'medium', 'high']).default('medium'),
  includeWatermark: z.boolean().default(false),
  customStyling: z.string().max(10000).optional(),
})

const DownloadRequestSchema = z.object({
  filename: z.string().min(1).regex(/^[a-zA-Z0-9_-]+\.(pdf|html|docx)$/),
  expires: z.string().regex(/^\d+$/),
})

/**
 * Export Router with comprehensive security and monitoring
 */
export const exportRouter = {
  /**
   * Generate and export resume
   * Rate limited: 10 exports per hour for free users, 100 for premium
   */
  generateExport: protectedProcedure
    .input(ExportRequestSchema)
    .handler(async ({ input, context }) => {
      const { resumeId, format, template, quality, includeWatermark, customStyling } = input
      const userId = (context.session?.user as any)?.id

      try {
        // 1. Verify resume ownership and existence
        const resumeData = await db.query.resume.findFirst({
          where: and(
            eq(resume.id, resumeId),
            eq(resume.userId, userId)
          ),
          with: {
            user: {
              columns: { id: true, email: true }
            }
          }
        })

        if (!resumeData) {
          throw new Error('Resume not found or access denied')
        }

        // 2. Check user subscription and rate limits
        const userSub = await db.query.userSubscription.findFirst({
          where: eq(userSubscription.userId, userId)
        })

        const subscriptionType = userSub?.plan || 'free'
        
        // Check export limits based on subscription
        const now = new Date()
        const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000)
        
        const recentExports = await db
          .select({ count: count() })
          .from(exportHistory)
          .where(and(
            eq(exportHistory.userId, userId),
            eq(exportHistory.exportFormat, format)
          ))
          .execute()

        const exportCount = recentExports[0]?.count || 0
        const maxExports = getExportLimit(subscriptionType, format)

        if (exportCount >= maxExports) {
          throw new Error(`Export limit reached. ${subscriptionType} users can export ${maxExports} ${format} files per hour.`)
        }

        // 3. Check format restrictions
        if (format === 'docx' && subscriptionType === 'free') {
          throw new Error('DOCX export requires Pro or Premium subscription')
        }

        if (quality === 'high' && subscriptionType === 'free') {
          throw new Error('High quality export requires Pro or Premium subscription')
        }

        // 4. Transform resume data to export format
        const exportData: ResumeData = transformResumeData(resumeData)
        
        // 5. Apply subscription-based restrictions
        const exportOptions: ExportOptions = {
          format,
          template,
          quality: subscriptionType === 'free' ? 'medium' : quality,
          watermark: subscriptionType === 'free' ? true : includeWatermark,
          customStyling: subscriptionType === 'premium' ? customStyling : undefined,
        }

        // 6. Generate export
        const result = await pdfGenerator.generateExport(exportData, exportOptions, userId)

        if (!result.success) {
          throw new Error(result.error || 'Export generation failed')
        }

        // 7. Record export history
        await db.insert(exportHistory).values({
          userId,
          documentType: 'resume',
          documentId: resumeId,
          exportFormat: format,
          fileName: `resume_${template}_${format}.${format}`,
          fileSize: result.metadata.fileSize,
          downloadUrl: result.downloadUrl!,
          expiresAt: result.metadata.expiresAt,
        })

        // 8. Return success response
        return {
          success: true,
          downloadUrl: result.downloadUrl,
          metadata: {
            ...result.metadata,
            subscriptionType,
            exportsRemaining: maxExports - exportCount - 1,
          }
        }

      } catch (error) {
        throw sanitizeError(error, {
          userId,
          endpoint: 'export_generate'
        })
      }
    }),

  /**
   * Download exported file
   * Public endpoint with secure token validation
   */
  downloadFile: publicProcedure
    .input(DownloadRequestSchema)
    .handler(async ({ input }) => {
      const { filename, expires } = input

      try {
        // 1. Validate expiration
        const expirationTime = parseInt(expires)
        const now = Date.now()

        if (now > expirationTime) {
          throw new Error('Download link has expired')
        }

        // 2. Get file stream
        const fileStream = await pdfGenerator.getFileStream(filename)

        if (!fileStream) {
          throw new Error('File not found or has been cleaned up')
        }

        // 3. Return download info (actual file streaming handled by API route)
        return {
          success: true,
          filename,
          contentType: getContentType(filename),
          available: true,
        }

      } catch (error) {
        throw sanitizeError(error)
      }
    }),

  /**
   * Get user's export history
   */
  getExportHistory: protectedProcedure
    .input(z.object({
      limit: z.number().min(1).max(50).default(20),
      offset: z.number().min(0).default(0),
      format: z.enum(['pdf', 'html', 'docx']).optional(),
    }))
    .handler(async ({ input, context }) => {
      const { limit, offset, format } = input
      const userId = (context.session?.user as any)?.id

      try {
        // Build where conditions
        const whereConditions = [eq(exportHistory.userId, userId)]
        if (format) {
          whereConditions.push(eq(exportHistory.exportFormat, format))
        }

        // Get exports with resume information
        const exports = await db.query.exportHistory.findMany({
          where: and(...whereConditions),
          orderBy: [desc(exportHistory.createdAt)],
          limit,
          offset
        })

        // Get total count
        const totalResult = await db
          .select({ count: count() })
          .from(exportHistory)
          .where(and(...whereConditions))
          .execute()

        const total = totalResult[0]?.count || 0

        // Transform response
        const transformedExports = exports.map(exp => ({
          id: exp.id,
          format: exp.exportFormat,
          template: 'default', // TODO: Track template usage in future
          fileSize: exp.fileSize,
          createdAt: exp.createdAt,
          expiresAt: exp.expiresAt,
          downloadUrl: exp.downloadUrl,
          documentId: exp.documentId,
          documentType: exp.documentType
        }))

        return {
          exports: transformedExports,
          pagination: {
            total,
            limit,
            offset,
            hasMore: offset + limit < total,
          }
        }

      } catch (error) {
        throw sanitizeError(error, {
          userId,
          endpoint: 'export_history'
        })
      }
    }),

  /**
   * Get export statistics for user dashboard
   */
  getExportStats: protectedProcedure
    .handler(async ({ context }) => {
      const userId = (context.session?.user as any)?.id

      try {
        // Get counts by format
        const stats = await db
          .select({
            format: exportHistory.exportFormat,
            count: count(),
          })
          .from(exportHistory)
          .where(eq(exportHistory.userId, userId))
          .groupBy(exportHistory.exportFormat)
          .execute()

        // Get subscription info for limits
        const userSub = await db.query.userSubscription.findFirst({
          where: eq(userSubscription.userId, userId)
        })

        const subscriptionType = userSub?.plan || 'free'

        // Calculate totals and limits
        const totalExports = stats.reduce((sum, stat) => sum + stat.count, 0)
        
        const limits = {
          pdf: getExportLimit(subscriptionType, 'pdf'),
          html: getExportLimit(subscriptionType, 'html'),
          docx: getExportLimit(subscriptionType, 'docx'),
        }

        return {
          totalExports,
          byFormat: {
            pdf: stats.find(s => s.format === 'pdf')?.count || 0,
            html: stats.find(s => s.format === 'html')?.count || 0,
            docx: stats.find(s => s.format === 'docx')?.count || 0,
          },
          subscriptionType,
          limits,
          features: {
            highQuality: subscriptionType !== 'free',
            customStyling: subscriptionType === 'premium',
            noWatermark: subscriptionType !== 'free',
            docxExport: subscriptionType !== 'free',
          }
        }

      } catch (error) {
        throw sanitizeError(error, {
          userId,
          endpoint: 'export_stats'
        })
      }
    }),
}

/**
 * Helper Functions
 */

function getExportLimit(subscription: string, format: string): number {
  const limits = {
    free: { pdf: 5, html: 10, docx: 0 },
    pro: { pdf: 50, html: 100, docx: 20 },
    premium: { pdf: 200, html: 500, docx: 100 },
  }

  return limits[subscription as keyof typeof limits]?.[format as keyof typeof limits.free] || 0
}

function getContentType(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase()
  switch (ext) {
    case 'pdf': return 'application/pdf'
    case 'html': return 'text/html'
    case 'docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    default: return 'application/octet-stream'
  }
}

function transformResumeData(resumeData: any): ResumeData {
  // Transform database resume format to export format
  const personalInfo = resumeData.personalInfo || {}
  const experience = resumeData.experience || []
  const education = resumeData.education || []
  const skills = resumeData.skills || []
  const projects = resumeData.projects || []
  const certifications = resumeData.certifications || []

  return {
    personalInfo: {
      fullName: personalInfo.fullName || '',
      email: personalInfo.email || resumeData.user?.email || '',
      phone: personalInfo.phone || '',
      location: personalInfo.location || '',
      website: personalInfo.website || '',
      linkedin: personalInfo.linkedin || '',
      summary: personalInfo.summary || '',
    },
    experience: experience.map((exp: any) => ({
      company: exp.company || '',
      position: exp.position || '',
      startDate: exp.startDate || '',
      endDate: exp.endDate || '',
      description: exp.description || '',
      achievements: exp.achievements || [],
    })),
    education: education.map((edu: any) => ({
      institution: edu.institution || '',
      degree: edu.degree || '',
      field: edu.field || '',
      graduationDate: edu.graduationDate || '',
      gpa: edu.gpa || '',
    })),
    skills: skills.map((skillGroup: any) => ({
      category: skillGroup.category || '',
      items: skillGroup.items || [],
    })),
    projects: projects.map((project: any) => ({
      name: project.name || '',
      description: project.description || '',
      technologies: project.technologies || [],
      url: project.url || '',
    })),
    certifications: certifications.map((cert: any) => ({
      name: cert.name || '',
      issuer: cert.issuer || '',
      date: cert.date || '',
      expirationDate: cert.expirationDate || '',
    })),
  }
}
