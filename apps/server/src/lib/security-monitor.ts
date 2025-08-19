import { NextRequest } from 'next/server';

interface SecurityEvent {
  type: 'auth_failure' | 'rate_limit_exceeded' | 'suspicious_activity' | 'sql_injection_attempt' | 'xss_attempt';
  ip: string;
  userAgent: string;
  timestamp: Date;
  details: Record<string, any>;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

class SecurityMonitor {
  private events: SecurityEvent[] = [];
  private suspiciousIPs = new Set<string>();
  private blockedIPs = new Set<string>();

  logSecurityEvent(event: Omit<SecurityEvent, 'timestamp'>) {
    const securityEvent: SecurityEvent = {
      ...event,
      timestamp: new Date(),
    };

    this.events.push(securityEvent);
    
    // Log to console in development, would use proper logging in production
    if (process.env.NODE_ENV === 'development') {
      console.warn(`[SECURITY] ${event.type}:`, event);
    }

    // Handle critical events
    if (event.severity === 'critical') {
      this.handleCriticalEvent(securityEvent);
    }

    // Track suspicious IPs
    if (event.severity === 'high' || event.severity === 'critical') {
      this.suspiciousIPs.add(event.ip);
    }

    // Clean old events (keep last 1000)
    if (this.events.length > 1000) {
      this.events = this.events.slice(-1000);
    }
  }

  private handleCriticalEvent(event: SecurityEvent) {
    // In production, this would:
    // 1. Send alerts to security team
    // 2. Temporarily block the IP
    // 3. Log to security monitoring system
    
    this.blockedIPs.add(event.ip);
    
    // Auto-unblock after 1 hour (in production, use Redis with TTL)
    setTimeout(() => {
      this.blockedIPs.delete(event.ip);
    }, 60 * 60 * 1000);
  }

  isIPBlocked(ip: string): boolean {
    return this.blockedIPs.has(ip);
  }

  isIPSuspicious(ip: string): boolean {
    return this.suspiciousIPs.has(ip);
  }

  getSecurityEvents(filter?: { 
    type?: SecurityEvent['type'], 
    severity?: SecurityEvent['severity'],
    since?: Date 
  }): SecurityEvent[] {
    let filtered = this.events;

    if (filter?.type) {
      filtered = filtered.filter(e => e.type === filter.type);
    }

    if (filter?.severity) {
      filtered = filtered.filter(e => e.severity === filter.severity);
    }

    if (filter?.since) {
      filtered = filtered.filter(e => e.timestamp >= filter.since!);
    }

    return filtered.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  // Detect potential SQL injection
  detectSQLInjection(input: string): boolean {
    const sqlPatterns = [
      /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER|EXEC|UNION)\b)/i,
      /(\b(OR|AND)\s+\d+\s*=\s*\d+)/i,
      /(;|\s*--|\s*\/\*|\*\/)/,
      /(\b(SCRIPT|JAVASCRIPT|VBSCRIPT)\b)/i
    ];

    return sqlPatterns.some(pattern => pattern.test(input));
  }

  // Detect potential XSS
  detectXSS(input: string): boolean {
    const xssPatterns = [
      /<script[^>]*>.*?<\/script>/gi,
      /javascript:/gi,
      /on\w+\s*=/gi,
      /<iframe[^>]*>/gi,
      /<object[^>]*>/gi,
      /<embed[^>]*>/gi
    ];

    return xssPatterns.some(pattern => pattern.test(input));
  }

  // Validate input and log security events
  validateInput(req: NextRequest, input: any, fieldName: string): boolean {
    const ip = this.extractIP(req);
    const userAgent = req.headers.get('user-agent') || 'unknown';

    if (typeof input === 'string') {
      // Check for SQL injection
      if (this.detectSQLInjection(input)) {
        this.logSecurityEvent({
          type: 'sql_injection_attempt',
          ip,
          userAgent,
          severity: 'critical',
          details: { field: fieldName, input: input.substring(0, 100) }
        });
        return false;
      }

      // Check for XSS
      if (this.detectXSS(input)) {
        this.logSecurityEvent({
          type: 'xss_attempt',
          ip,
          userAgent,
          severity: 'high',
          details: { field: fieldName, input: input.substring(0, 100) }
        });
        return false;
      }
    }

    return true;
  }

  private extractIP(req: NextRequest): string {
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
    
    // Fallback to connecting IP from Next.js context
    return req.nextUrl.hostname || 'unknown';
  }

  // Generate security report
  generateSecurityReport(hours = 24): {
    summary: Record<string, number>,
    events: SecurityEvent[],
    topIPs: Array<{ ip: string, count: number }>,
    recommendations: string[]
  } {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);
    const events = this.getSecurityEvents({ since });

    const summary = events.reduce((acc, event) => {
      acc[event.type] = (acc[event.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const ipCounts = events.reduce((acc, event) => {
      acc[event.ip] = (acc[event.ip] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const topIPs = Object.entries(ipCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .map(([ip, count]) => ({ ip, count }));

    const recommendations = this.generateRecommendations(events);

    return { summary, events, topIPs, recommendations };
  }

  private generateRecommendations(events: SecurityEvent[]): string[] {
    const recommendations: string[] = [];

    const criticalEvents = events.filter(e => e.severity === 'critical');
    if (criticalEvents.length > 0) {
      recommendations.push('Critical security events detected. Review and strengthen input validation.');
    }

    const authFailures = events.filter(e => e.type === 'auth_failure');
    if (authFailures.length > 10) {
      recommendations.push('High number of authentication failures. Consider implementing account lockout.');
    }

    const rateLimitEvents = events.filter(e => e.type === 'rate_limit_exceeded');
    if (rateLimitEvents.length > 5) {
      recommendations.push('Rate limiting is being triggered frequently. Monitor for potential abuse.');
    }

    return recommendations;
  }
}

// Export singleton instance
export const securityMonitor = new SecurityMonitor();

// Middleware helper function
export function securityMiddleware(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0] || 
             req.headers.get('x-real-ip') || 
             req.nextUrl.hostname || 'unknown';
  
  // Check if IP is blocked
  if (securityMonitor.isIPBlocked(ip)) {
    return new Response('Forbidden', { status: 403 });
  }

  return null; // Continue processing
}
