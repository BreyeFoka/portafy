import 'server-only';
import { db } from '../db';
import { sql } from 'drizzle-orm';

interface DatabaseMetrics {
  activeConnections: number;
  slowQueries: number;
  avgQueryTime: number;
  errorRate: number;
}

interface QueryPerformanceConfig {
  slowQueryThreshold: number; // milliseconds
  maxQueryTime: number; // milliseconds
  enableQueryLogging: boolean;
}

class DatabaseOptimizer {
  private config: QueryPerformanceConfig;
  private queryMetrics: Map<string, { count: number; totalTime: number; errors: number }> = new Map();

  constructor(config: Partial<QueryPerformanceConfig> = {}) {
    this.config = {
      slowQueryThreshold: 1000, // 1 second
      maxQueryTime: 30000, // 30 seconds
      enableQueryLogging: process.env.NODE_ENV === 'development',
      ...config,
    };
  }

  /**
   * Execute query with performance monitoring
   */
  async executeQuery<T>(
    queryName: string,
    queryFn: () => Promise<T>,
    timeout?: number
  ): Promise<T> {
    const startTime = Date.now();
    const queryTimeout = timeout || this.config.maxQueryTime;

    try {
      // Set up query timeout
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => {
          reject(new Error(`Query '${queryName}' timed out after ${queryTimeout}ms`));
        }, queryTimeout);
      });

      // Execute query with timeout
      const result = await Promise.race([queryFn(), timeoutPromise]);
      
      const executionTime = Date.now() - startTime;
      this.recordQueryMetrics(queryName, executionTime, false);

      // Log slow queries
      if (executionTime > this.config.slowQueryThreshold && this.config.enableQueryLogging) {
        console.warn(`Slow query detected: ${queryName} took ${executionTime}ms`);
      }

      return result;
    } catch (error) {
      const executionTime = Date.now() - startTime;
      this.recordQueryMetrics(queryName, executionTime, true);

      if (this.config.enableQueryLogging) {
        console.error(`Query error: ${queryName} failed after ${executionTime}ms`, error);
      }

      throw error;
    }
  }

  /**
   * Record query performance metrics
   */
  private recordQueryMetrics(queryName: string, executionTime: number, hasError: boolean): void {
    const existing = this.queryMetrics.get(queryName) || { count: 0, totalTime: 0, errors: 0 };
    
    this.queryMetrics.set(queryName, {
      count: existing.count + 1,
      totalTime: existing.totalTime + executionTime,
      errors: existing.errors + (hasError ? 1 : 0),
    });
  }

  /**
   * Get database performance metrics
   */
  async getDatabaseMetrics(): Promise<DatabaseMetrics> {
    try {
      // Get connection count (PostgreSQL specific)
      const connectionResult = await db.execute(
        sql`SELECT count(*) as active_connections FROM pg_stat_activity WHERE state = 'active'`
      );
      const connectionData = connectionResult.rows[0] as { active_connections: number };

      const slowQueries = Array.from(this.queryMetrics.values())
        .filter(metric => metric.totalTime / metric.count > this.config.slowQueryThreshold)
        .length;

      const totalQueries = Array.from(this.queryMetrics.values())
        .reduce((sum, metric) => sum + metric.count, 0);

      const totalTime = Array.from(this.queryMetrics.values())
        .reduce((sum, metric) => sum + metric.totalTime, 0);

      const totalErrors = Array.from(this.queryMetrics.values())
        .reduce((sum, metric) => sum + metric.errors, 0);

      return {
        activeConnections: Number(connectionData?.active_connections) || 0,
        slowQueries,
        avgQueryTime: totalQueries > 0 ? totalTime / totalQueries : 0,
        errorRate: totalQueries > 0 ? (totalErrors / totalQueries) * 100 : 0,
      };
    } catch (error) {
      console.error('Failed to get database metrics:', error);
      return {
        activeConnections: 0,
        slowQueries: 0,
        avgQueryTime: 0,
        errorRate: 0,
      };
    }
  }

  /**
   * Clean up old metrics (call periodically)
   */
  clearMetrics(): void {
    this.queryMetrics.clear();
  }

  /**
   * Get query performance report
   */
  getPerformanceReport(): Array<{
    queryName: string;
    count: number;
    avgTime: number;
    errorRate: number;
  }> {
    return Array.from(this.queryMetrics.entries()).map(([queryName, metrics]) => ({
      queryName,
      count: metrics.count,
      avgTime: metrics.totalTime / metrics.count,
      errorRate: (metrics.errors / metrics.count) * 100,
    }));
  }
}

// Singleton instance
export const dbOptimizer = new DatabaseOptimizer();

/**
 * Database query wrapper with automatic optimization
 */
export async function optimizedQuery<T>(
  name: string,
  queryFn: () => Promise<T>,
  timeout?: number
): Promise<T> {
  return dbOptimizer.executeQuery(name, queryFn, timeout);
}

/**
 * Prepared statement cache for better performance
 */
class PreparedStatementCache {
  private cache = new Map<string, any>();
  private maxSize = 100;

  set(key: string, statement: any): void {
    if (this.cache.size >= this.maxSize) {
      // Remove oldest entry
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }
    this.cache.set(key, statement);
  }

  get(key: string): any {
    return this.cache.get(key);
  }

  clear(): void {
    this.cache.clear();
  }
}

export const preparedStatementsCache = new PreparedStatementCache();
