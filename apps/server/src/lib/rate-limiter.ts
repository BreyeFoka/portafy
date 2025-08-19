import { NextRequest } from 'next/server';

// Rate limiting store (in production, use Redis or database)
const rateLimitStore = new Map<string, { count: number; lastReset: number }>();

interface RateLimitOptions {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Max requests per window
  keyGenerator?: (req: NextRequest) => string;
}

export function rateLimit(options: RateLimitOptions) {
  const { windowMs, maxRequests, keyGenerator } = options;

  return (req: NextRequest) => {
    // Generate key (default to IP address)
    const key = keyGenerator ? keyGenerator(req) : getClientIP(req);
    
    const now = Date.now();
    const entry = rateLimitStore.get(key) || { count: 0, lastReset: now };

    // Reset count if window has expired
    if (now - entry.lastReset > windowMs) {
      entry.count = 0;
      entry.lastReset = now;
    }

    // Increment count
    entry.count++;
    rateLimitStore.set(key, entry);

    // Check if limit exceeded
    if (entry.count > maxRequests) {
      return {
        limited: true,
        remaining: 0,
        resetTime: entry.lastReset + windowMs,
      };
    }

    return {
      limited: false,
      remaining: maxRequests - entry.count,
      resetTime: entry.lastReset + windowMs,
    };
  };
}

// Extract client IP address
function getClientIP(req: NextRequest): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  const realIP = req.headers.get('x-real-ip');
  const cfConnectingIP = req.headers.get('cf-connecting-ip');
  
  if (forwardedFor) {
    return forwardedFor.split(',')[0].trim();
  }
  
  if (realIP) {
    return realIP;
  }
  
  if (cfConnectingIP) {
    return cfConnectingIP;
  }
  
  return req.nextUrl.hostname || 'unknown';
}

// Specific rate limiters for different endpoints
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 5, // 5 attempts per 15 minutes
  keyGenerator: (req) => `auth:${getClientIP(req)}`,
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 100, // 100 requests per 15 minutes
  keyGenerator: (req) => `api:${getClientIP(req)}`,
});

export const createLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  maxRequests: 10, // 10 creates per hour
  keyGenerator: (req) => `create:${getClientIP(req)}`,
});

// Clean up old entries periodically (run this in a background job)
export function cleanupRateLimitStore() {
  const now = Date.now();
  const oneHour = 60 * 60 * 1000;
  
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now - entry.lastReset > oneHour) {
      rateLimitStore.delete(key);
    }
  }
}
