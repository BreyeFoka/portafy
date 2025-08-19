import { pgTable, text, timestamp, boolean, integer, uuid, jsonb, pgEnum } from "drizzle-orm/pg-core";
import { user } from "./auth";

// Enums for different types
export const subscriptionPlanEnum = pgEnum("subscription_plan", ["free", "pro", "premium"]);
export const resumeStatusEnum = pgEnum("resume_status", ["draft", "completed", "archived"]);
export const coverLetterStatusEnum = pgEnum("cover_letter_status", ["draft", "completed", "archived"]);
export const portfolioStatusEnum = pgEnum("portfolio_status", ["draft", "published", "archived"]);

// User subscription table
export const userSubscription = pgTable("user_subscription", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  plan: subscriptionPlanEnum("plan").notNull().default("free"),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  stripePriceId: text("stripe_price_id"),
  subscriptionStartDate: timestamp("subscription_start_date"),
  subscriptionEndDate: timestamp("subscription_end_date"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Resume table
export const resume = pgTable("resume", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  status: resumeStatusEnum("status").notNull().default("draft"),
  templateId: text("template_id").notNull().default("basic"),
  personalInfo: jsonb("personal_info"), // Name, email, phone, address, etc.
  summary: text("summary"),
  experience: jsonb("experience"), // Array of work experiences
  education: jsonb("education"), // Array of educational background
  skills: jsonb("skills"), // Array of skills with categories
  projects: jsonb("projects"), // Array of projects
  certifications: jsonb("certifications"), // Array of certifications
  languages: jsonb("languages"), // Array of languages
  customSections: jsonb("custom_sections"), // Array of custom sections
  aiOptimizations: jsonb("ai_optimizations"), // AI suggestions and optimizations
  targetJobTitle: text("target_job_title"),
  targetCompany: text("target_company"),
  keywords: jsonb("keywords"), // Array of keywords for ATS optimization
  isPublic: boolean("is_public").notNull().default(false),
  downloadCount: integer("download_count").notNull().default(0),
  lastExportedAt: timestamp("last_exported_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Cover Letter table
export const coverLetter = pgTable("cover_letter", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
  resumeId: uuid("resume_id").references(() => resume.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  status: coverLetterStatusEnum("status").notNull().default("draft"),
  company: text("company"),
  position: text("position"),
  jobDescription: text("job_description"),
  content: text("content"), // The actual cover letter content
  aiGenerated: boolean("ai_generated").notNull().default(false),
  aiPrompt: text("ai_prompt"), // The prompt used to generate this cover letter
  customizations: jsonb("customizations"), // User customizations to AI-generated content
  downloadCount: integer("download_count").notNull().default(0),
  lastExportedAt: timestamp("last_exported_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Portfolio table
export const portfolio = pgTable("portfolio", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  resumeId: uuid("resume_id").references(() => resume.id, { onDelete: "set null" }),
  slug: text("slug").notNull().unique(), // For portafy.site/username or custom domain
  title: text("title").notNull(),
  status: portfolioStatusEnum("status").notNull().default("draft"),
  customDomain: text("custom_domain"), // For premium users
  templateId: text("template_id").notNull().default("modern"),
  theme: jsonb("theme"), // Color scheme, fonts, etc.
  sections: jsonb("sections"), // Array of portfolio sections (about, projects, contact, etc.)
  socialLinks: jsonb("social_links"), // LinkedIn, GitHub, etc.
  seoSettings: jsonb("seo_settings"), // Meta description, keywords, etc.
  analytics: jsonb("analytics"), // View counts, visitor data, etc.
  isPublic: boolean("is_public").notNull().default(false),
  viewCount: integer("view_count").notNull().default(0),
  lastPublishedAt: timestamp("last_published_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Templates table for resumes and portfolios
export const template = pgTable("template", {
  id: text("id").primaryKey(), // e.g., "modern-resume", "classic-portfolio"
  name: text("name").notNull(),
  description: text("description"),
  type: text("type").notNull(), // "resume" or "portfolio"
  category: text("category"), // "modern", "classic", "creative", etc.
  isPremium: boolean("is_premium").notNull().default(false),
  previewImage: text("preview_image"),
  configSchema: jsonb("config_schema"), // JSON schema for template configuration
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// Export history for tracking downloads and usage
export const exportHistory = pgTable("export_history", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
  documentType: text("document_type").notNull(), // "resume", "cover_letter", "portfolio"
  documentId: uuid("document_id").notNull(),
  exportFormat: text("export_format").notNull(), // "pdf", "docx", "html"
  fileName: text("file_name"),
  fileSize: integer("file_size"), // in bytes
  downloadUrl: text("download_url"), // If stored externally
  expiresAt: timestamp("expires_at"), // For temporary download links
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// AI usage tracking for billing and optimization
export const aiUsage = pgTable("ai_usage", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
  feature: text("feature").notNull(), // "resume_autofill", "cover_letter_generation", "keyword_optimization"
  tokensUsed: integer("tokens_used").notNull().default(0),
  requestData: jsonb("request_data"), // The input data for the AI request
  responseData: jsonb("response_data"), // The AI response
  cost: integer("cost"), // Cost in cents
  model: text("model"), // AI model used
  processingTime: integer("processing_time"), // in milliseconds
  success: boolean("success").notNull().default(true),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
