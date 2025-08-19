import { z } from 'zod';

/**
 * Environment variable validation schema
 */
const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().url('Invalid database URL'),
  
  // Authentication
  BETTER_AUTH_SECRET: z.string().min(32, 'Auth secret must be at least 32 characters'),
  BETTER_AUTH_URL: z.string().url('Invalid auth URL'),
  
  // CORS
  CORS_ORIGIN: z.string().url('Invalid CORS origin URL').optional(),
  
  // Social Auth (optional)
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),
  
  // Node environment
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  
  // Ports
  PORT: z.string().regex(/^\d+$/, 'Port must be a number').optional(),
});

/**
 * Validate environment variables on startup
 */
export function validateEnvironment(): void {
  try {
    envSchema.parse(process.env);
    console.log('✅ Environment variables validated successfully');
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('❌ Environment validation failed:');
      error.issues.forEach(err => {
        console.error(`  - ${err.path.join('.')}: ${err.message}`);
      });
      
      console.error('\n📋 Required environment variables:');
      console.error('  - DATABASE_URL: PostgreSQL connection string');
      console.error('  - BETTER_AUTH_SECRET: Random 32+ character string');
      console.error('  - BETTER_AUTH_URL: Base URL for auth callbacks');
      console.error('  - CORS_ORIGIN: Frontend URL for CORS (optional in dev)');
      
      process.exit(1);
    }
    
    throw error;
  }
}

/**
 * Get validated environment variables with fallbacks
 */
export function getEnvironment() {
  return {
    isDevelopment: process.env.NODE_ENV === 'development',
    isProduction: process.env.NODE_ENV === 'production',
    isTest: process.env.NODE_ENV === 'test',
    
    database: {
      url: process.env.DATABASE_URL!,
    },
    
    auth: {
      secret: process.env.BETTER_AUTH_SECRET!,
      url: process.env.BETTER_AUTH_URL!,
      requireEmailVerification: process.env.NODE_ENV === 'production',
    },
    
    cors: {
      origin: process.env.CORS_ORIGIN || 'http://localhost:3001',
    },
    
    social: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        enabled: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
      },
      github: {
        clientId: process.env.GITHUB_CLIENT_ID,
        clientSecret: process.env.GITHUB_CLIENT_SECRET,
        enabled: !!(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET),
      },
    },
    
    server: {
      port: parseInt(process.env.PORT || '3000', 10),
    },
  };
}

/**
 * Security check for production environment
 */
export function validateProductionSecurity(): void {
  if (process.env.NODE_ENV !== 'production') {
    return;
  }

  const issues: string[] = [];

  // Check for development defaults in production
  if (process.env.BETTER_AUTH_SECRET === 'dev-secret-key') {
    issues.push('Using development auth secret in production');
  }

  if (process.env.DATABASE_URL?.includes('localhost')) {
    issues.push('Using localhost database URL in production');
  }

  if (process.env.CORS_ORIGIN?.includes('localhost')) {
    issues.push('Using localhost CORS origin in production');
  }

  // Check for required HTTPS
  if (!process.env.BETTER_AUTH_URL?.startsWith('https://')) {
    issues.push('Auth URL must use HTTPS in production');
  }

  if (!process.env.CORS_ORIGIN?.startsWith('https://')) {
    issues.push('CORS origin must use HTTPS in production');
  }

  if (issues.length > 0) {
    console.error('🚨 Production security issues detected:');
    issues.forEach(issue => console.error(`  - ${issue}`));
    process.exit(1);
  }

  console.log('✅ Production security validation passed');
}

// Auto-validate on import
if (typeof window === 'undefined') { // Server-side only
  validateEnvironment();
  validateProductionSecurity();
}
