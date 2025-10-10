/**
 * LightRate Client Express
 * 
 * Express middleware for LightRate API rate limiting with local token buckets
 */

import { Request, Response, NextFunction } from 'express';
import { LightRateClient } from 'lightrate-client';
import {
  LightrateConfigureOptions,
  LightrateMiddlewareOptions,
  LightrateMiddleware
} from './types';

// Export types
export * from './types';

// Global singleton client instance
let globalClient: LightRateClient | null = null;
let globalConfig: LightrateConfigureOptions | null = null;

/**
 * Configure the global LightRate client
 * This should be called once at application startup before using the middleware
 * 
 * @param options - Configuration options including API key and application ID
 * @throws Error if API key or application ID is missing
 * 
 * @example
 * configure({
 *   apiKey: process.env.LIGHTRATE_API_KEY,
 *   applicationId: process.env.LIGHTRATE_APPLICATION_ID,
 *   clientOptions: {
 *     defaultLocalBucketSize: 10,
 *     timeout: 30
 *   }
 * });
 */
export function configure(options: LightrateConfigureOptions): void {
  if (!options.apiKey) {
    throw new Error('LightRate: API key is required');
  }

  if (!options.applicationId) {
    throw new Error('LightRate: Application ID is required');
  }

  globalConfig = options;
  
  // Create or recreate the global client
  // Map localBucketSize to the client's expected defaultLocalBucketSize
  const clientOptions = options.clientOptions || {};
  const mappedOptions = {
    ...clientOptions,
    defaultLocalBucketSize: clientOptions.localBucketSize
  };
  
  globalClient = new LightRateClient(
    options.apiKey,
    options.applicationId,
    mappedOptions
  );
}

/**
 * Get the global LightRate client instance
 * @throws Error if client has not been configured
 */
function getClient(): LightRateClient {
  if (!globalClient) {
    throw new Error(
      'LightRate client not configured. Call configure() before using middleware.'
    );
  }
  return globalClient;
}

/**
 * Reset the global client configuration (useful for testing)
 */
export function reset(): void {
  globalClient = null;
  globalConfig = null;
}

/**
 * Get the current global configuration
 */
export function getConfiguration(): LightrateConfigureOptions | null {
  return globalConfig;
}

/**
 * Default handler for rate limit exceeded responses
 */
const defaultRateLimitHandler = (req: Request, res: Response): void => {
  res.status(429).json({
    error: 'Too Many Requests',
    message: 'Rate limit exceeded. Please try again later.'
  });
};

/**
 * Default function to get user identifier from request
 */
const defaultGetUserIdentifier = (req: Request): string | undefined => {
  // Try to get user ID from req.user (common pattern from passport, etc.)
  if (req.user && typeof req.user === 'object' && 'id' in req.user) {
    return String((req.user as any).id);
  }
  return undefined;
};

/**
 * Create a LightRate middleware instance
 * 
 * This factory function creates an Express middleware that automatically
 * rate limits requests using the configured LightRate client. Multiple
 * middleware instances can be created with different options, but they
 * all share the same underlying client and token buckets.
 * 
 * @param options - Middleware configuration options
 * @returns Express middleware function
 * @throws Error if global client has not been configured
 * 
 * @example
 * // Basic usage with default settings
 * app.use(lightrateMiddleware());
 * 
 * @example
 * // Custom user identifier
 * app.use(lightrateMiddleware({
 *   getUserIdentifier: (req) => req.headers['x-api-key']
 * }));
 * 
 * @example
 * // Custom rate limit handler
 * app.use(lightrateMiddleware({
 *   getUserIdentifier: (req) => req.user?.id,
 *   onRateLimitExceeded: (req, res) => {
 *     res.status(429).json({
 *       error: 'Rate limit exceeded',
 *       userId: req.user?.id
 *     });
 *   }
 * }));
 * 
 * @example
 * // Different middleware for different routes
 * const userLimiter = lightrateMiddleware({
 *   getUserIdentifier: (req) => req.user?.id
 * });
 * const ipLimiter = lightrateMiddleware({
 *   getUserIdentifier: (req) => req.ip
 * });
 * app.use('/api/user/*', userLimiter);
 * app.use('/api/public/*', ipLimiter);
 */
export function lightrateMiddleware(
  options: LightrateMiddlewareOptions = {}
): LightrateMiddleware {
  // Get handlers from options or use defaults
  const getUserIdentifier = options.getUserIdentifier || defaultGetUserIdentifier;
  const onRateLimitExceeded = options.onRateLimitExceeded || defaultRateLimitHandler;

  // Return the middleware function
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Get the client (this will throw if not configured)
      const client = getClient();

      // Get user identifier
      const userIdentifier = getUserIdentifier(req) || 'Anonymous';

      // Consume a token from the local bucket
      const response = await client.consumeLocalBucketToken(
        userIdentifier,
        undefined, // operation (not used)
        req.path,  // path
        req.method // httpMethod
      );

      // Check if token consumption was successful
      if (response.success) {
        // Token consumed successfully, continue with request
        return next();
      } else {
        // No tokens available, call the rate limit handler
        return onRateLimitExceeded(req, res);
      }
    } catch (error: any) {
      // Handle errors gracefully
      // Log the error but allow the request to continue
      // This ensures rate limiting failures don't break the application
      
      if (error.message && error.message.includes('not configured')) {
        // Re-throw configuration errors as they need to be fixed
        throw error;
      }

      // For API errors, network errors, etc., log and continue
      if (process.env.NODE_ENV !== 'test') {
        console.warn('LightRate middleware error:', error.message || error);
      }
      
      // Continue with the request
      return next();
    }
  };
}

// Default export for convenience
export default {
  configure,
  lightrateMiddleware,
  reset,
  getConfiguration
};

