import 'server-only';
import { NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'crypto';

const CSRF_TOKEN_LENGTH = 32;
const CSRF_COOKIE_NAME = '__csrf-token';
const CSRF_HEADER_NAME = 'x-csrf-token';

/**
 * Generate a cryptographically secure CSRF token
 */
export function generateCSRFToken(): string {
  return crypto.randomBytes(CSRF_TOKEN_LENGTH).toString('hex');
}

/**
 * Set CSRF token in httpOnly cookie
 */
export async function setCSRFToken(): Promise<string> {
  const token = generateCSRFToken();
  const cookieStore = await cookies();
  
  cookieStore.set(CSRF_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 60 * 60 * 24, // 24 hours
    path: '/',
  });

  return token;
}

/**
 * Verify CSRF token from request
 */
export async function verifyCSRFToken(req: NextRequest): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const tokenFromCookie = cookieStore.get(CSRF_COOKIE_NAME)?.value;
    const tokenFromHeader = req.headers.get(CSRF_HEADER_NAME);

    if (!tokenFromCookie || !tokenFromHeader) {
      return false;
    }

    // Use constant-time comparison to prevent timing attacks
    return crypto.timingSafeEqual(
      Buffer.from(tokenFromCookie, 'hex'),
      Buffer.from(tokenFromHeader, 'hex')
    );
  } catch (error) {
    console.error('CSRF token verification failed:', error);
    return false;
  }
}

/**
 * CSRF protection middleware
 */
export async function csrfProtection(req: NextRequest): Promise<boolean> {
  // Skip CSRF for GET, HEAD, OPTIONS requests
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return true;
  }

  // Skip CSRF for auth endpoints (they have their own protection)
  if (req.nextUrl.pathname.startsWith('/api/auth/')) {
    return true;
  }

  return await verifyCSRFToken(req);
}

/**
 * Get CSRF token for client-side use
 */
export async function getCSRFToken(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    return cookieStore.get(CSRF_COOKIE_NAME)?.value || null;
  } catch {
    return null;
  }
}
