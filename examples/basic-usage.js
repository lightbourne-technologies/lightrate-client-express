/**
 * Basic usage example for lightrate-client-express
 * 
 * This example demonstrates how to set up the LightRate middleware
 * in a simple Express application with different rate limiting strategies.
 */

const express = require('express');
const { configure, lightrateMiddleware } = require('../dist/index');

const app = express();
app.use(express.json());

// Step 1: Configure the global LightRate client
// This should be done once at application startup
configure({
  apiKey: process.env.LIGHTRATE_API_KEY || 'your_api_key',
  applicationId: process.env.LIGHTRATE_APPLICATION_ID || 'your_app_id',
  clientOptions: {
    defaultLocalBucketSize: 10,
    timeout: 30,
    bucketSizeConfigs: {
      paths: {
        '/api/admin/reports': 50,  // Larger bucket for expensive operations
        '/api/public/status': 100   // Large bucket for status checks
      }
    }
  }
});

// Middleware to simulate authenticated user
app.use((req, res, next) => {
  // In a real app, this would come from your auth middleware (passport, etc.)
  req.user = {
    id: req.headers['x-user-id'] || 'anonymous'
  };
  next();
});

// Step 2: Create different middleware instances for different scenarios

// User-authenticated routes (rate limit by user ID)
const userRateLimiter = lightrateMiddleware({
  getUserIdentifier: (req) => req.user?.id,
  onRateLimitExceeded: (req, res) => {
    res.status(429).json({
      error: 'Too Many Requests',
      message: 'You have exceeded your rate limit. Please try again later.',
      userId: req.user?.id
    });
  }
});

// API key routes (rate limit by API key)
const apiKeyRateLimiter = lightrateMiddleware({
  getUserIdentifier: (req) => req.headers['x-api-key'],
  onRateLimitExceeded: (req, res) => {
    res.status(429).json({
      error: 'API Rate Limit Exceeded',
      message: 'Your API key has exceeded its rate limit.',
      retryAfter: 60
    });
  }
});

// Public routes (rate limit by IP address)
const ipRateLimiter = lightrateMiddleware({
  getUserIdentifier: (req) => req.ip,
  onRateLimitExceeded: (req, res) => {
    res.status(429).json({
      error: 'Too Many Requests',
      message: 'Please slow down your requests.'
    });
  }
});

// Step 3: Apply middleware to routes

// Public endpoints - rate limited by IP
app.get('/api/public/status', ipRateLimiter, (req, res) => {
  res.json({ 
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

app.get('/api/public/info', ipRateLimiter, (req, res) => {
  res.json({ 
    name: 'My API',
    version: '1.0.0'
  });
});

// User endpoints - rate limited by user ID
app.get('/api/user/profile', userRateLimiter, (req, res) => {
  res.json({ 
    userId: req.user.id,
    profile: {
      name: 'John Doe',
      email: 'john@example.com'
    }
  });
});

app.post('/api/user/update', userRateLimiter, (req, res) => {
  res.json({ 
    success: true,
    message: 'Profile updated',
    userId: req.user.id
  });
});

// API key endpoints - rate limited by API key
app.get('/api/v1/data', apiKeyRateLimiter, (req, res) => {
  res.json({ 
    data: [1, 2, 3, 4, 5],
    apiKey: req.headers['x-api-key']
  });
});

app.post('/api/admin/reports', apiKeyRateLimiter, (req, res) => {
  // Expensive operation
  res.json({ 
    report: 'Generated report data',
    generatedAt: new Date().toISOString()
  });
});

// Global middleware for all other routes
app.use(userRateLimiter);

app.get('/api/default', (req, res) => {
  res.json({ message: 'This route uses the global rate limiter' });
});

// Error handling
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    error: 'Internal Server Error',
    message: err.message
  });
});

// Start server
const PORT = process.env.PORT || 3002;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log('\nExample requests:');
  console.log(`  curl http://localhost:${PORT}/api/public/status`);
  console.log(`  curl -H "X-User-Id: user123" http://localhost:${PORT}/api/user/profile`);
  console.log(`  curl -H "X-API-Key: your-api-key" http://localhost:${PORT}/api/v1/data`);
  console.log('\nTry making multiple requests rapidly to see rate limiting in action!');
});

