import winston from 'winston';
import path from 'path';
import { fileURLToPath } from 'url';

// Get directory name in ES module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Create logs directory if it doesn't exist
const logsDir = path.join(process.cwd(), 'logs');

try {
  const fs = await import('fs/promises');
  await fs.mkdir(logsDir, { recursive: true });
} catch (err) {
  if (err.code !== 'EEXIST') {
    console.error('Failed to create logs directory:', err);
    process.exit(1);
  }
}

// Define log format
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json()
);

// Define console format for development
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({ format: 'HH:mm:ss' }),
  winston.format.printf(({ level, message, timestamp, stack, ...meta }) => {
    let log = `${timestamp} [${level}]: ${message}`;
    if (stack) {
      log += `\n${stack}`;
    }
    if (Object.keys(meta).length > 0) {
      log += `\n${JSON.stringify(meta, null, 2)}`;
    }
    return log;
  })
);

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: logFormat,
  defaultMeta: { 
    service: 'health-risk-profiler',
    env: process.env.NODE_ENV || 'development'
  },
  transports: [
    // Write all logs with level `error` and below to `error.log`
    new winston.transports.File({ 
      filename: path.join(logsDir, 'error.log'),
      level: 'error',
      maxsize: 10485760, // 10MB
      maxFiles: 5,
      tailable: true
    }),
    // Write all logs to `combined.log`
    new winston.transports.File({ 
      filename: path.join(logsDir, 'combined.log'),
      maxsize: 10485760, // 10MB
      maxFiles: 5,
      tailable: true
    })
  ],
  exitOnError: false // Don't exit on handled exceptions
});

// If we're not in production, log to the `console` with the format:
// `${info.level}: ${info.message} JSON.stringify({ ...rest })`
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: consoleFormat,
    handleExceptions: true,
    handleRejections: true
  }));
}

// Create a stream for morgan (HTTP request logging)
logger.stream = {
  write: (message) => {
    logger.info(message.trim());
  }
};

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', { 
    message: error.message, 
    stack: error.stack,
    name: error.name
  });
  // Don't exit immediately, let the server handle it
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', { 
    promise, 
    reason: reason.message || reason,
    stack: reason.stack
  });
});

// Helper methods for structured logging
logger.logRequest = (req, res, responseTime) => {
  const logData = {
    method: req.method,
    url: req.url,
    statusCode: res.statusCode,
    responseTime: `${responseTime}ms`,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    contentLength: res.get('Content-Length')
  };

  if (res.statusCode >= 400) {
    logger.warn('HTTP Request Error', logData);
  } else {
    logger.info('HTTP Request', logData);
  }
};

logger.logOCR = (imagePath, success, duration, details = {}) => {
  const logData = {
    imagePath,
    success,
    duration: `${duration}ms`,
    ...details
  };

  if (success) {
    logger.info('OCR Processing Success', logData);
  } else {
    logger.error('OCR Processing Failed', logData);
  }
};

logger.logAI = (operation, success, duration, details = {}) => {
  const logData = {
    operation,
    success,
    duration: `${duration}ms`,
    ...details
  };

  if (success) {
    logger.info('AI Operation Success', logData);
  } else {
    logger.error('AI Operation Failed', logData);
  }
};

logger.logRiskCalculation = (factors, score, level, details = {}) => {
  logger.info('Risk Calculation', {
    factorCount: factors.length,
    factors: factors.slice(0, 5), // Log first 5 factors
    score,
    level,
    ...details
  });
};

logger.logValidation = (type, success, errors = []) => {
  const logData = {
    validationType: type,
    success,
    errorCount: errors.length
  };

  if (errors.length > 0) {
    logData.errors = errors.slice(0, 3); // Log first 3 errors
  }

  if (success) {
    logger.debug('Validation Success', logData);
  } else {
    logger.warn('Validation Failed', logData);
  }
};

logger.logSecurity = (event, details = {}) => {
  logger.warn('Security Event', {
    event,
    timestamp: new Date().toISOString(),
    ...details
  });
};

// Performance logging
logger.startTimer = (label) => {
  const start = Date.now();
  return {
    end: (details = {}) => {
      const duration = Date.now() - start;
      logger.debug('Performance Timer', {
        label,
        duration: `${duration}ms`,
        ...details
      });
      return duration;
    }
  };
};

// Health check logging
logger.logHealthCheck = (status, checks = {}) => {
  logger.info('Health Check', {
    status,
    checks,
    timestamp: new Date().toISOString()
  });
};

// Service startup logging
logger.logStartup = (service, port, environment) => {
  logger.info('Service Started', {
    service,
    port,
    environment,
    nodeVersion: process.version,
    timestamp: new Date().toISOString()
  });
};

// Database/External service logging
logger.logExternalService = (service, operation, success, duration, details = {}) => {
  const logData = {
    service,
    operation,
    success,
    duration: `${duration}ms`,
    ...details
  };

  if (success) {
    logger.debug('External Service Success', logData);
  } else {
    logger.error('External Service Failed', logData);
  }
};

export default logger;