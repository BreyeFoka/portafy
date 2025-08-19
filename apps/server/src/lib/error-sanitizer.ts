import 'server-only';

interface SanitizedError {
  message: string;
  code?: string;
  statusCode: number;
  timestamp: string;
}

interface ErrorContext {
  userId?: string;
  ip?: string;
  userAgent?: string;
  endpoint?: string;
  method?: string;
}

/**
 * Sanitize error messages to prevent information disclosure
 */
export function sanitizeError(error: unknown, context?: ErrorContext): SanitizedError {
  const timestamp = new Date().toISOString();
  
  // Generate unique error ID for tracking
  const errorId = generateErrorId();
  
  // Log the full error internally (never send to client)
  logErrorInternally(error, errorId, context);

  // Determine error type and create safe response
  if (error instanceof Error) {
    return sanitizeKnownError(error, errorId);
  }

  // Unknown error type - return generic message
  return {
    message: 'An unexpected error occurred. Please try again.',
    code: 'INTERNAL_ERROR',
    statusCode: 500,
    timestamp,
  };
}

/**
 * Sanitize known error types
 */
function sanitizeKnownError(error: Error, errorId: string): SanitizedError {
  const timestamp = new Date().toISOString();

  // Database errors
  if (isDatabaseError(error)) {
    return {
      message: 'A database error occurred. Please try again.',
      code: 'DATABASE_ERROR',
      statusCode: 500,
      timestamp,
    };
  }

  // Validation errors (safe to expose)
  if (isValidationError(error)) {
    return {
      message: sanitizeValidationMessage(error.message),
      code: 'VALIDATION_ERROR',
      statusCode: 400,
      timestamp,
    };
  }

  // Authentication errors
  if (isAuthError(error)) {
    return {
      message: 'Authentication failed. Please check your credentials.',
      code: 'AUTH_ERROR',
      statusCode: 401,
      timestamp,
    };
  }

  // Authorization errors
  if (isAuthorizationError(error)) {
    return {
      message: 'You do not have permission to perform this action.',
      code: 'AUTHORIZATION_ERROR',
      statusCode: 403,
      timestamp,
    };
  }

  // Rate limit errors
  if (isRateLimitError(error)) {
    return {
      message: 'Too many requests. Please try again later.',
      code: 'RATE_LIMIT_ERROR',
      statusCode: 429,
      timestamp,
    };
  }

  // Network/timeout errors
  if (isNetworkError(error)) {
    return {
      message: 'A network error occurred. Please check your connection.',
      code: 'NETWORK_ERROR',
      statusCode: 503,
      timestamp,
    };
  }

  // Default to generic error
  return {
    message: 'An error occurred while processing your request.',
    code: 'INTERNAL_ERROR',
    statusCode: 500,
    timestamp,
  };
}

/**
 * Check if error is a database error
 */
function isDatabaseError(error: Error): boolean {
  const dbErrorPatterns = [
    /connection.*failed/i,
    /timeout.*database/i,
    /constraint.*violation/i,
    /duplicate.*key/i,
    /relation.*does not exist/i,
    /syntax error/i,
  ];
  
  return dbErrorPatterns.some(pattern => pattern.test(error.message)) ||
         error.name.includes('Database') ||
         error.name.includes('Connection');
}

/**
 * Check if error is a validation error
 */
function isValidationError(error: Error): boolean {
  return error.name === 'ZodError' ||
         error.name === 'ValidationError' ||
         error.message.includes('validation') ||
         error.message.includes('Invalid input');
}

/**
 * Check if error is an authentication error
 */
function isAuthError(error: Error): boolean {
  return error.message.includes('UNAUTHORIZED') ||
         error.message.includes('Invalid credentials') ||
         error.message.includes('Authentication');
}

/**
 * Check if error is an authorization error
 */
function isAuthorizationError(error: Error): boolean {
  return error.message.includes('FORBIDDEN') ||
         error.message.includes('Access denied') ||
         error.message.includes('Permission denied');
}

/**
 * Check if error is a rate limit error
 */
function isRateLimitError(error: Error): boolean {
  return error.message.includes('Rate limit') ||
         error.message.includes('Too many requests') ||
         error.name === 'RateLimitError';
}

/**
 * Check if error is a network error
 */
function isNetworkError(error: Error): boolean {
  return error.message.includes('ECONNREFUSED') ||
         error.message.includes('ETIMEDOUT') ||
         error.message.includes('Network') ||
         error.name === 'NetworkError';
}

/**
 * Sanitize validation messages to remove sensitive information
 */
function sanitizeValidationMessage(message: string): string {
  // Remove file paths
  message = message.replace(/\/[^\s]+/g, '[PATH]');
  
  // Remove specific database column names that might be sensitive
  message = message.replace(/\b(password|secret|key|token)\b/gi, '[FIELD]');
  
  // Remove SQL-like content
  message = message.replace(/\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE)\b/gi, '[SQL]');
  
  // Limit message length
  if (message.length > 200) {
    message = message.substring(0, 200) + '...';
  }
  
  return message;
}

/**
 * Generate unique error ID for tracking
 */
function generateErrorId(): string {
  return `err_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Log error internally for debugging (never expose to client)
 */
function logErrorInternally(error: unknown, errorId: string, context?: ErrorContext): void {
  const logEntry = {
    errorId,
    timestamp: new Date().toISOString(),
    error: {
      name: error instanceof Error ? error.name : 'Unknown',
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    },
    context: {
      userId: context?.userId || 'anonymous',
      ip: context?.ip ? maskIP(context.ip) : 'unknown',
      userAgent: context?.userAgent ? sanitizeUserAgent(context.userAgent) : 'unknown',
      endpoint: context?.endpoint || 'unknown',
      method: context?.method || 'unknown',
    },
    environment: process.env.NODE_ENV,
  };

  // In production, you would send this to your logging service
  if (process.env.NODE_ENV === 'development') {
    console.error('Internal Error Log:', JSON.stringify(logEntry, null, 2));
  } else {
    // In production, send to logging service like Winston, Sentry, etc.
    console.error(`Error ${errorId}:`, error);
  }
}

/**
 * Mask IP address for privacy
 */
function maskIP(ip: string): string {
  if (ip.includes(':')) {
    // IPv6
    const parts = ip.split(':');
    return parts.slice(0, 4).join(':') + ':****';
  } else {
    // IPv4
    const parts = ip.split('.');
    return parts.slice(0, 2).join('.') + '.***.***.';
  }
}

/**
 * Sanitize user agent string
 */
function sanitizeUserAgent(userAgent: string): string {
  // Keep only browser and OS info, remove detailed version numbers
  return userAgent
    .replace(/\d+\.\d+\.\d+/g, 'X.X.X') // Replace version numbers
    .substring(0, 200); // Limit length
}

/**
 * Create safe error response for API endpoints
 */
export function createErrorResponse(error: unknown, context?: ErrorContext): Response {
  const sanitized = sanitizeError(error, context);
  
  return new Response(JSON.stringify({
    error: sanitized.message,
    code: sanitized.code,
    timestamp: sanitized.timestamp,
  }), {
    status: sanitized.statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}
