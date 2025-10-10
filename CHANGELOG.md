# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2025-10-10

### Added
- Initial release of lightrate-client-express
- Express middleware for LightRate API rate limiting
- Singleton client architecture for shared token buckets
- `configure()` function to initialize global client
- `lightrateMiddleware()` factory function for creating middleware instances
- Support for custom user identifier extraction
- Support for custom rate limit exceeded handlers
- Per-route middleware customization
- TypeScript support with full type definitions
- CommonJS and ES Module builds
- Comprehensive README with examples
- Basic usage example demonstrating multiple middleware instances
- Graceful error handling for API and network errors

