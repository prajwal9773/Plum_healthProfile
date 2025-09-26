import logger from '../utils/logger.js';

// Custom error classes
class ValidationError extends Error {
  constructor(message, details = null) {
    super(message);
    this.name = 'ValidationError';
    this.statusCode = 400;
    this.details = details;
  }
}

class OCRError extends Error {
  constructor(message, details = null) {
    super(message);
    this.name = 'OCRError';
    this.statusCode = 422;
    this.details = details;
  }
}

class AIServiceError extends Error {
  constructor(message, details = null) {
    super(message);
    this.name = 'AIServiceError';
    this.statusCode = 503;
    this.details = details;
  }
}

class RiskCalculationError extends Error {
  constructor(message, details = null) {
    super(message);
    this.name = 'RiskCalculationError';
    this.statusCode = 500;
    this.details = details;
  }
}

// Main error handler middleware
const errorHandler = (err, req, res, next) => {
  logger.error('Error occurred', {
    name: err.name,
    message: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });

  // Default error response
  let statusCode = 500;
  let message = 'Internal server error';
  let details = null;
  let errorType = 'InternalError';

  // Handle specific error types
  if (err instanceof ValidationError) {
    statusCode = err.statusCode;
    message = err.message;
    details = err.details;
    errorType = 'ValidationError';
  } else if (err instanceof OCRError) {
    statusCode = err.statusCode;
    message = err.message;
    details = err.details;
    errorType = 'OCRError';
  } else if (err instanceof AIServiceError) {
    statusCode = err.statusCode;
    message = err.message;
    details = err.details;
    errorType = 'AIServiceError';
  } else if (err instanceof RiskCalculationError) {
    statusCode = err.statusCode;
    message = err.message;
    details = err.details;
    errorType = 'RiskCalculationError';
  } else if (err.name === 'MulterError') {
    // Handle multer file upload errors
    statusCode = 400;
    errorType = 'FileUploadError';
    
    switch (err.code) {
      case 'LIMIT_FILE_SIZE':
        message = 'File too large';
        details = `Maximum file size: ${err.field} bytes`;
        break;
      case 'LIMIT_FILE_COUNT':
        message = 'Too many files';
        details = `Maximum files: ${err.limit}`;
        break;
      case 'LIMIT_UNEXPECTED_FILE':
        message = 'Unexpected field';
        details = `Field name: ${err.field}`;
        break;
      default:
        message = 'File upload error';
        details = err.message;
    }
  } else if (err.name === 'ValidationError' && err.details) {
    // Handle Joi validation errors
    statusCode = 400;
    message = 'Validation failed';
    details = err.details.map(detail => detail.message);
    errorType = 'ValidationError';
  } else if (err.code === 'ENOENT') {
    statusCode = 404;
    message = 'File not found';
    errorType = 'FileNotFoundError';
  } else if (err.code === 'EACCES') {
    statusCode = 403;
    message = 'Permission denied';
    errorType = 'PermissionError';
  } else if (err.name === 'SyntaxError' && err.message.includes('JSON')) {
    statusCode = 400;
    message = 'Invalid JSON format';
    errorType = 'JSONParseError';
  }

  // Build error response
  const errorResponse = {
    status: 'error',
    error: {
      type: errorType,
      message: message,
      timestamp: new Date().toISOString(),
      requestId: req.id || generateRequestId()
    }
  };

  // Add details in development mode or for validation errors
  if (details && (process.env.NODE_ENV === 'development' || statusCode === 400)) {
    errorResponse.error.details = details;
  }

  // Add stack trace in development mode
  if (process.env.NODE_ENV === 'development') {
    errorResponse.error.stack = err.stack;
  }

  // Log different severity levels
  if (statusCode >= 500) {
    logger.error('Server error', { error: err, statusCode, url: req.url });
  } else if (statusCode >= 400) {
    logger.warn('Client error', { error: err.message, statusCode, url: req.url });
  }

  res.status(statusCode).json(errorResponse);
};

// Async error wrapper
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Generate request ID for error tracking
const generateRequestId = () => {
  return Math.random().toString(36).substring(2, 15) + 
         Math.random().toString(36).substring(2, 15);
};

// Handle 404 errors
const notFoundHandler = (req, res) => {
  logger.warn('Route not found', { 
    url: req.url, 
    method: req.method,
    ip: req.ip 
  });
  
  res.status(404).json({
    status: 'error',
    error: {
      type: 'NotFoundError',
      message: 'Route not found',
      path: req.originalUrl,
      method: req.method,
      timestamp: new Date().toISOString()
    }
  });
};

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception', { error: err });
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection', { reason, promise });
  process.exit(1);
});

export  {
  errorHandler,
  asyncHandler,
  notFoundHandler,
  ValidationError,
  OCRError,
  AIServiceError,
  RiskCalculationError
};