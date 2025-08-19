import { z } from "zod";

// Enhanced validation schemas with security considerations
export const securePasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must not exceed 128 characters")
  .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
    "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character");

export const secureEmailSchema = z
  .string()
  .email("Invalid email address")
  .max(254, "Email address too long")
  .transform(email => email.toLowerCase().trim());

export const secureNameSchema = z
  .string()
  .min(2, "Name must be at least 2 characters")
  .max(50, "Name must not exceed 50 characters")
  .regex(/^[a-zA-Z\s'-]+$/, "Name can only contain letters, spaces, hyphens, and apostrophes")
  .transform(name => name.trim());

export const secureUrlSchema = z
  .string()
  .url("Invalid URL format")
  .max(2048, "URL too long")
  .refine(url => {
    try {
      const parsed = new URL(url);
      return ['http:', 'https:'].includes(parsed.protocol);
    } catch {
      return false;
    }
  }, "Only HTTP and HTTPS URLs are allowed");

export const secureTitleSchema = z
  .string()
  .min(1, "Title is required")
  .max(100, "Title must not exceed 100 characters")
  .transform(title => title.trim())
  .refine(title => title.length > 0, "Title cannot be empty after trimming");

export const secureTextSchema = z
  .string()
  .max(10000, "Text content too long")
  .transform(text => text.trim());

export const securePhoneSchema = z
  .string()
  .max(20, "Phone number too long")
  .regex(/^[\+]?[1-9][\d\s\-\(\)\.]{6,18}$/, "Invalid phone number format")
  .optional();

// UUID validation
export const uuidSchema = z
  .string()
  .uuid("Invalid UUID format");

// Sanitization helpers
export function sanitizeHtml(input: string): string {
  // Basic HTML sanitization - in production, use a proper library like DOMPurify
  return input
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

export function sanitizeFileName(filename: string): string {
  return filename
    .replace(/[^a-zA-Z0-9\-_\.]/g, '_')
    .replace(/_{2,}/g, '_')
    .substring(0, 255);
}

// SQL injection prevention helpers
export function escapeSqlString(input: string): string {
  return input.replace(/'/g, "''");
}

// XSS prevention for user content
export function sanitizeUserContent(content: string): string {
  return sanitizeHtml(content)
    .replace(/javascript:/gi, '')
    .replace(/vbscript:/gi, '')
    .replace(/on\w+=/gi, '');
}

// Validate file uploads
export const fileUploadSchema = z.object({
  filename: z.string().max(255).refine(name => 
    /^[a-zA-Z0-9\-_\.]+$/.test(name), "Invalid filename"
  ),
  mimetype: z.string().refine(type => 
    ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'].includes(type),
    "Unsupported file type"
  ),
  size: z.number().max(5 * 1024 * 1024, "File too large (max 5MB)")
});

// Rate limiting validation
export function validateRateLimit(req: any, limit: number = 100): boolean {
  // This would integrate with the rate limiter
  return true; // Placeholder
}
