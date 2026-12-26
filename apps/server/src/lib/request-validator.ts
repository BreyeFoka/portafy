import 'server-only';
import { NextRequest } from 'next/server';
import { createErrorResponse } from './error-sanitizer';

interface RequestValidationConfig {
  maxBodySize: number; // bytes
  maxUrlLength: number;
  maxHeaderSize: number;
  allowedMethods: string[];
  allowedContentTypes: string[];
  maxFiles: number;
  maxFileSize: number;
}

const DEFAULT_CONFIG: RequestValidationConfig = {
  maxBodySize: 10 * 1024 * 1024, // 10MB
  maxUrlLength: 2048,
  maxHeaderSize: 8192,
  allowedMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedContentTypes: [
    'application/json',
    'application/x-www-form-urlencoded',
    'multipart/form-data',
    'text/plain',
  ],
  maxFiles: 10,
  maxFileSize: 5 * 1024 * 1024, // 5MB per file
};

/**
 * Validate incoming request for security and resource limits
 */
export async function validateRequest(
  req: NextRequest,
  config: Partial<RequestValidationConfig> = {}
): Promise<{ isValid: boolean; error?: Response }> {
  const validationConfig = { ...DEFAULT_CONFIG, ...config };
  
  try {
    // Check HTTP method
    if (!validationConfig.allowedMethods.includes(req.method)) {
      return reject(405, 'METHOD_NOT_ALLOWED', `Method ${req.method} not allowed`);
    }

    // Check URL length
    if (req.url.length > validationConfig.maxUrlLength) {
      return reject(414, 'URL_TOO_LONG', 'URL too long');
    }

    // Check headers size
    const headerSize = calculateHeadersSize(req.headers);
    if (headerSize > validationConfig.maxHeaderSize) {
      return reject(431, 'HEADERS_TOO_LARGE', 'Headers too large');
    }

    // Check content type for requests with body
    if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
      const contentType = req.headers.get('content-type');
      if (contentType && !isAllowedContentType(contentType, validationConfig.allowedContentTypes)) {
        return reject(415, 'UNSUPPORTED_CONTENT_TYPE', 'Unsupported content type');
      }

      // Check body size
      const bodyValidation = await validateRequestBody(req, validationConfig);
      if (!bodyValidation.isValid) {
        return bodyValidation;
      }
    }

    // Validate query parameters
    const queryValidation = validateQueryParameters(req);
    if (!queryValidation.isValid) {
      return queryValidation;
    }

    return { isValid: true };
  } catch (error) {
    return {
      isValid: false,
      error: createErrorResponse(
        error,
        { method: req.method, endpoint: req.nextUrl.pathname }
      ),
    };
  }
}

/**
 * A rejected request is the client's fault, so answer with the matching 4xx
 * status and a message that says what was wrong. Sending these through
 * createErrorResponse turned every one of them into a generic 500.
 */
function reject(status: number, code: string, message: string): { isValid: false; error: Response } {
  return {
    isValid: false,
    error: new Response(JSON.stringify({ error: message, code, timestamp: new Date().toISOString() }), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    }),
  };
}

/**
 * Calculate total size of headers
 */
function calculateHeadersSize(headers: Headers): number {
  let size = 0;
  headers.forEach((value, key) => {
    size += key.length + value.length + 4; // +4 for ": " and "\r\n"
  });
  return size;
}

/**
 * Check if content type is allowed
 */
function isAllowedContentType(contentType: string, allowedTypes: string[]): boolean {
  const normalizedContentType = contentType.split(';')[0].trim().toLowerCase();
  return allowedTypes.some(allowed => 
    normalizedContentType === allowed ||
    normalizedContentType.startsWith(allowed + '/')
  );
}

/**
 * Validate request body size and content
 */
async function validateRequestBody(
  req: NextRequest,
  config: RequestValidationConfig
): Promise<{ isValid: boolean; error?: Response }> {
  try {
    const contentLength = req.headers.get('content-length');
    
    // Check content-length header if present
    if (contentLength) {
      const size = parseInt(contentLength, 10);
      if (isNaN(size) || size > config.maxBodySize) {
        return reject(413, 'BODY_TOO_LARGE', 'Request body too large');
      }
    }

    // For multipart/form-data, validate file uploads
    const contentType = req.headers.get('content-type');
    if (contentType?.includes('multipart/form-data')) {
      return await validateFileUploads(req, config);
    }

    return { isValid: true };
  } catch (error) {
    return {
      isValid: false,
      error: createErrorResponse(
        error,
        { method: req.method, endpoint: req.nextUrl.pathname }
      ),
    };
  }
}

/**
 * Validate file uploads in multipart requests
 */
async function validateFileUploads(
  req: NextRequest,
  config: RequestValidationConfig
): Promise<{ isValid: boolean; error?: Response }> {
  try {
    // This is a simplified validation - in a real app you'd need to parse the multipart data
    // For now, we'll just check the content-length
    const contentLength = req.headers.get('content-length');
    if (contentLength) {
      const size = parseInt(contentLength, 10);
      if (size > config.maxBodySize) {
        return reject(413, 'BODY_TOO_LARGE', 'File upload too large');
      }
    }

    return { isValid: true };
  } catch (error) {
    return {
      isValid: false,
      error: createErrorResponse(
        error,
        { method: req.method, endpoint: req.nextUrl.pathname }
      ),
    };
  }
}

/**
 * Validate query parameters for potential attacks
 */
function validateQueryParameters(req: NextRequest): { isValid: boolean; error?: Response } {
  try {
    const searchParams = req.nextUrl.searchParams;
    
    // Check for excessively long parameter values
    for (const [key, value] of searchParams.entries()) {
      if (key.length > 100 || value.length > 1000) {
        return reject(414, 'QUERY_TOO_LONG', 'Query parameter too long');
      }

      // Check for suspicious patterns
      if (containsSuspiciousPatterns(key) || containsSuspiciousPatterns(value)) {
        return reject(400, 'INVALID_QUERY', 'Invalid query parameter');
      }
    }

    // Limit total number of parameters
    if (Array.from(searchParams.keys()).length > 50) {
      return reject(400, 'TOO_MANY_QUERY_PARAMS', 'Too many query parameters');
    }

    return { isValid: true };
  } catch (error) {
    return {
      isValid: false,
      error: createErrorResponse(
        error,
        { method: req.method, endpoint: req.nextUrl.pathname }
      ),
    };
  }
}

/**
 * Check for suspicious patterns in query parameters
 */
function containsSuspiciousPatterns(value: string): boolean {
  const suspiciousPatterns = [
    // SQL injection patterns
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|UNION)\b)/i,
    /(--)|(\/\*)|(\*\/)/,
    /(\b(OR|AND)\b.*=.*)/i,
    
    // XSS patterns
    /<script[^>]*>.*?<\/script>/i,
    /javascript:/i,
    /on\w+\s*=/i,
    
    // Path traversal
    /\.\.[\/\\]/,
    /[\/\\]etc[\/\\]/i,
    
    // Command injection
    /[;&|`]/,
    /\$\(/,
  ];

  return suspiciousPatterns.some(pattern => pattern.test(value));
}

/**
 * Rate limiting for specific endpoints
 */
export const REQUEST_LIMITS = {
  auth: {
    maxBodySize: 1024, // 1KB for auth requests
    maxFiles: 0, // No file uploads for auth
  },
  api: {
    maxBodySize: 1024 * 1024, // 1MB for API requests
    maxFiles: 1,
  },
  upload: {
    maxBodySize: 10 * 1024 * 1024, // 10MB for uploads
    maxFiles: 10,
    maxFileSize: 5 * 1024 * 1024, // 5MB per file
  },
} as const;
