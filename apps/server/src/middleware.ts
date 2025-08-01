import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const res = NextResponse.next();
  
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
      "Content-Type, Authorization, Cookie, X-Requested-With, Accept, Origin, Cache-Control"
    );
    res.headers.set("Access-Control-Max-Age", "86400"); // 24 hours
    
    return new Response(null, { status: 200, headers: res.headers });
  }

  // For actual requests, set CORS headers if origin is allowed
  if (origin && allowedOrigins.includes(origin)) {
    res.headers.set("Access-Control-Allow-Origin", origin);
    res.headers.set("Access-Control-Allow-Credentials", "true");
  }

  // Security headers
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("X-XSS-Protection", "1; mode=block");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", 
    "camera=(), microphone=(), geolocation=(), payment=()"
  );
  
  // CSP header for additional protection
  res.headers.set("Content-Security-Policy", 
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; connect-src 'self' https:; frame-ancestors 'none';"
  );

  return res;
}

export const config = {
  matcher: [
    '/api/:path*',
    '/rpc/:path*',
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
}
