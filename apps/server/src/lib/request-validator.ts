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
      return {
        isValid: false,
        error: createErrorResponse(
          new Error(`Method ${req.method} not allowed`),
          { method: req.method, endpoint: req.nextUrl.pathname }
        ),
      };
    }

    // Check URL length
    if (req.url.length > validationConfig.maxUrlLength) {
      return {
        isValid: false,
        error: createErrorResponse(
          new Error('URL too long'),
          { method: req.method, endpoint: req.nextUrl.pathname }
        ),
      };
    }

    // Check headers size
    const headerSize = calculateHeadersSize(req.headers);
    if (headerSize > validationConfig.maxHeaderSize) {
      return {
        isValid: false,
        error: createErrorResponse(
          new Error('Headers too large'),
          { method: req.method, endpoint: req.nextUrl.pathname }
        ),
      };
    }

    // Check content type for requests with body
    if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
      const contentType = req.headers.get('content-type');
      if (contentType && !isAllowedContentType(contentType, validationConfig.allowedContentTypes)) {
        return {
          isValid: false,
          error: createErrorResponse(
            new Error('Unsupported content type'),
            { method: req.method, endpoint: req.nextUrl.pathname }
          ),
        };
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
        return {
          isValid: false,
          error: createErrorResponse(
            new Error('Request body too large'),
            { method: req.method, endpoint: req.nextUrl.pathname }
          ),
        };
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
        return {
          isValid: false,
          error: createErrorResponse(
            new Error('File upload too large'),
            { method: req.method, endpoint: req.nextUrl.pathname }
          ),
        };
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
        return {
          isValid: false,
          error: createErrorResponse(
            new Error('Query parameter too long'),
            { method: req.method, endpoint: req.nextUrl.pathname }
          ),
        };
      }

      // Check for suspicious patterns
      if (containsSuspiciousPatterns(key) || containsSuspiciousPatterns(value)) {
        return {
          isValid: false,
          error: createErrorResponse(
            new Error('Invalid query parameter'),
            { method: req.method, endpoint: req.nextUrl.pathname }
          ),
        };
      }
    }

    // Limit total number of parameters
    if (Array.from(searchParams.keys()).length > 50) {
      return {
        isValid: false,
        error: createErrorResponse(
          new Error('Too many query parameters'),
          { method: req.method, endpoint: req.nextUrl.pathname }
        ),
      };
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
