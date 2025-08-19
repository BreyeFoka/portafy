import 'server-only';
import { NextRequest } from 'next/server';
import { cookies } from 'next/headers';

const CSRF_COOKIE_NAME = '__csrf-token';
const CSRF_HEADER_NAME = 'x-csrf-token';
const TOKEN_LENGTH = 32; // 32 bytes = 256 bits

/**
 * Generate cryptographically secure random bytes using Web Crypto API (Edge Runtime compatible)
 */
function generateSecureRandom(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

/**
 * Convert bytes to hex string
 */
function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Convert hex string to bytes
 */
function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return bytes;
}

/**
 * Constant-time comparison to prevent timing attacks
 */
function constantTimeEquals(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a[i] ^ b[i];
  }
  
  return result === 0;
}

/**
 * Generate a cryptographically secure CSRF token
 */
export function generateCSRFToken(): string {
  const randomBytes = generateSecureRandom(TOKEN_LENGTH);
  return bytesToHex(randomBytes);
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
    maxAge: 60 * 60, // 1 hour
    path: '/',
  });

  return token;
}

/**
 * Verify CSRF token from request
 */
export async function verifyCSRFToken(req: NextRequest): Promise<boolean> {
  try {
    const tokenFromHeader = req.headers.get(CSRF_HEADER_NAME);
    const cookieStore = await cookies();
    const tokenFromCookie = cookieStore.get(CSRF_COOKIE_NAME)?.value;

    if (!tokenFromHeader || !tokenFromCookie) {
      return false;
    }

    // Constant-time comparison to prevent timing attacks
    const headerBytes = hexToBytes(tokenFromHeader);
    const cookieBytes = hexToBytes(tokenFromCookie);
    
    return constantTimeEquals(headerBytes, cookieBytes);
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

  // Skip CSRF for RPC endpoints in development (TODO: implement proper CSRF for RPC in production)
  if (process.env.NODE_ENV === 'development' && req.nextUrl.pathname.startsWith('/rpc/')) {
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
