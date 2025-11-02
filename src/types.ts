/**
 * Type definitions for lightrate-client-express
 */

import { Request, Response, NextFunction } from 'express';

/**
 * Extend Express Request to include optional user property
 * This is a common pattern in Express apps using authentication middleware
 */
declare global {
  namespace Express {
    interface Request {
      user?: {
        id?: string | number;
        [key: string]: any;
      };
    }
  }
}

/**
 * Client configuration options
 */
export interface ClientOptions {
  /**
   * Default size for local token buckets (default: 5)
   */
  defaultLocalBucketSize?: number;

  /**
   * API request timeout in seconds (default: 30)
   */
  timeout?: number;

  /**
   * Number of retry attempts for API requests (default: 3)
   */
  retryAttempts?: number;

  /**
   * Logger for request logging
   */
  logger?: any;
}

/**
 * Configuration options for the global LightRate client
 */
export interface LightrateConfigureOptions {
  /**
   * Your LightRate API key (required)
   */
  apiKey: string;

  /**
   * Your LightRate Application ID (required)
   */
  applicationId: string;

  /**
   * Optional client configuration
   */
  clientOptions?: ClientOptions;
}

/**
 * Options for creating a LightRate middleware instance
 */
export interface LightrateMiddlewareOptions {
  /**
   * Function to extract user identifier from the request
   * Defaults to req.user?.id if not provided
   * 
   * @param req - Express request object
   * @returns User identifier string, or undefined to skip rate limiting
   * 
   * @example
   * // Use user ID
   * getUserIdentifier: (req) => req.user?.id
   * 
   * @example
   * // Use API key from header
   * getUserIdentifier: (req) => req.headers['x-api-key']
   * 
   * @example
   * // Use IP address
   * getUserIdentifier: (req) => req.ip
   */
  getUserIdentifier?: (req: Request) => string | undefined;

  /**
   * Custom handler for rate limit exceeded responses
   * Defaults to a JSON response with 429 status
   * 
   * @param req - Express request object
   * @param res - Express response object
   * 
   * @example
   * onRateLimitExceeded: (req, res) => {
   *   res.status(429).json({
   *     error: 'Too Many Requests',
   *     message: 'Please try again later'
   *   });
   * }
   */
  onRateLimitExceeded?: (req: Request, res: Response) => void;
}

/**
 * Express middleware function type
 */
export type LightrateMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<void>;

