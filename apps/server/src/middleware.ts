import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { validateRequest, REQUEST_LIMITS } from "./lib/request-validator";
import { csrfProtection, setCSRFToken } from "./lib/csrf";
import { authLimiter, apiLimiter, createLimiter } from "./lib/rate-limiter";
import { securityMonitor } from "./lib/security-monitor";

export async function middleware(req: NextRequest) {
  const startTime = Date.now();
  const res = NextResponse.next();
  
  try {
    // Early security validation
    const requestValidation = await validateRequest(req, getRequestLimits(req.nextUrl.pathname));
    if (!requestValidation.isValid && requestValidation.error) {
      return requestValidation.error;
    }

    // Rate limiting based on endpoint
    const rateLimitResult = await applyRateLimit(req);
    if (rateLimitResult) {
      return rateLimitResult;
    }

    // CSRF protection for state-changing requests
    const csrfValid = await csrfProtection(req);
    if (!csrfValid) {
      await securityMonitor.logSecurityEvent({
        type: 'suspicious_activity',
        ip: req.headers.get('x-forwarded-for') || req.nextUrl.hostname,
        userAgent: req.headers.get('user-agent') || 'unknown',
        details: { reason: 'CSRF token validation failed', endpoint: req.nextUrl.pathname },
        severity: 'high',
      });

      return new Response(JSON.stringify({ error: 'CSRF token validation failed' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Set CSRF token for new sessions
    if (req.method === 'GET' && req.nextUrl.pathname === '/') {
      await setCSRFToken();
    }

    // Security input monitoring
    await monitorRequest(req);
    
    // Get the origin from the request
    const origin = req.headers.get("origin");
    const allowedOrigins = [
      process.env.CORS_ORIGIN || "http://localhost:3001",
      "http://localhost:3001", // Development fallback
      "https://your-production-domain.com" // Add your production domain
    ];

    // Handle CORS for preflight requests
    if (req.method === "OPTIONS") {
      // Only allow CORS from allowed origins
      if (origin && allowedOrigins.includes(origin)) {
        res.headers.set("Access-Control-Allow-Origin", origin);
      }
      
      res.headers.set("Access-Control-Allow-Credentials", "true");
      res.headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
      res.headers.set("Access-Control-Allow-Headers", 
        "Content-Type, Authorization, Cookie, X-Requested-With, Accept, Origin, Cache-Control, X-CSRF-Token"
      );
      res.headers.set("Access-Control-Max-Age", "86400"); // 24 hours
      
      return new Response(null, { status: 200, headers: res.headers });
    }

    // For actual requests, set CORS headers if origin is allowed
    if (origin && allowedOrigins.includes(origin)) {
      res.headers.set("Access-Control-Allow-Origin", origin);
      res.headers.set("Access-Control-Allow-Credentials", "true");
    }

    // Enhanced security headers
    res.headers.set("X-Content-Type-Options", "nosniff");
    res.headers.set("X-Frame-Options", "DENY");
    res.headers.set("X-XSS-Protection", "1; mode=block");
    res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    res.headers.set("Permissions-Policy", 
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), bluetooth=()"
    );
    
    // Strict Transport Security for HTTPS
    if (process.env.NODE_ENV === 'production') {
      res.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    }
    
    // Enhanced CSP header for additional protection
    const cspDirectives = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'", // Consider removing unsafe-* in production
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "font-src 'self' data:",
      "connect-src 'self' https:",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "media-src 'self'",
    ];
    
    res.headers.set("Content-Security-Policy", cspDirectives.join('; '));

    // Add request processing time header for monitoring
    const processingTime = Date.now() - startTime;
    res.headers.set("X-Processing-Time", `${processingTime}ms`);

    // Add security response headers
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.headers.set("Pragma", "no-cache");
    res.headers.set("Expires", "0");

    return res;
  } catch (error) {
    // Log security middleware errors
    console.error('Security middleware error:', error);
    
    await securityMonitor.logSecurityEvent({
      type: 'suspicious_activity',
      ip: req.headers.get('x-forwarded-for') || req.nextUrl.hostname,
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: { reason: 'Middleware error', error: String(error) },
      severity: 'high',
    });

    return new Response(JSON.stringify({ error: 'Security validation failed' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

/**
 * Get request limits based on endpoint
 */
function getRequestLimits(pathname: string) {
  if (pathname.startsWith('/api/auth/')) {
    return REQUEST_LIMITS.auth;
  }
  if (pathname.startsWith('/api/upload/')) {
    return REQUEST_LIMITS.upload;
  }
  return REQUEST_LIMITS.api;
}

/**
 * Apply rate limiting based on endpoint
 */
async function applyRateLimit(req: NextRequest): Promise<Response | null> {
  try {
    if (req.nextUrl.pathname.startsWith('/api/auth/')) {
      const authResult = await authLimiter(req);
      if (authResult.limited) {
        return new Response(JSON.stringify({ error: 'Too many authentication attempts' }), {
          status: 429,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    } else if (req.nextUrl.pathname.startsWith('/api/') || req.nextUrl.pathname.startsWith('/rpc/')) {
      const apiResult = await apiLimiter(req);
      if (apiResult.limited) {
        return new Response(JSON.stringify({ error: 'Too many API requests' }), {
          status: 429,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }
  } catch (error) {
    console.error('Rate limiting error:', error);
  }
  
  return null;
}

/**
 * Monitor request for security threats
 */
async function monitorRequest(req: NextRequest): Promise<void> {
  try {
    const url = req.nextUrl.toString();
    const userAgent = req.headers.get('user-agent') || '';
    
    // Monitor query parameters and URL for suspicious content
    securityMonitor.validateInput(req, url, 'url');

    // Monitor User-Agent for suspicious patterns
    if (userAgent && (userAgent.length > 500 || containsSuspiciousUserAgent(userAgent))) {
      await securityMonitor.logSecurityEvent({
        type: 'suspicious_activity',
        ip: req.headers.get('x-forwarded-for') || req.nextUrl.hostname,
        userAgent: userAgent,
        details: { reason: 'Suspicious User-Agent', userAgent: userAgent.substring(0, 100) },
        severity: 'medium',
      });
    }
  } catch (error) {
    // Don't block requests on monitoring errors
    console.error('Request monitoring error:', error);
  }
}

/**
 * Check for suspicious User-Agent patterns
 */
function containsSuspiciousUserAgent(userAgent: string): boolean {
  const suspiciousPatterns = [
    /sqlmap/i,
    /nikto/i,
    /nessus/i,
    /nmap/i,
    /curl/i,
    /wget/i,
    /python-requests/i,
    /bot.*spider/i,
    /<script/i,
  ];
  
  return suspiciousPatterns.some(pattern => pattern.test(userAgent));
}

export const config = {
  matcher: [
    '/api/:path*',
    '/rpc/:path*',
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}
