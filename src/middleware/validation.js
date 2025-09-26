import Joi from 'joi';
import logger from '../utils/logger.js';

// Schema for text input validation
const textInputSchema = Joi.alternatives().try(
  // Object input
  Joi.object({
    age: Joi.number().integer().min(0).max(120).optional(),
    smoker: Joi.alternatives().try(
      Joi.boolean(),
      Joi.string().valid('yes', 'no', 'true', 'false', 'current', 'former', 'never')
    ).optional(),
    exercise: Joi.string().min(1).max(100).optional(),
    diet: Joi.string().min(1).max(100).optional()
  }).min(1), // At least one field required
  
  // String input
  Joi.string().min(10).max(1000)
);

// Schema for step-by-step inputs
const answersSchema = Joi.object({
  age: Joi.number().integer().min(0).max(120).optional(),
  smoker: Joi.alternatives().try(
    Joi.boolean(),
    Joi.string().valid('yes', 'no', 'true', 'false', 'current', 'former', 'never')
  ).optional(),
  exercise: Joi.string().min(1).max(100).optional(),
  diet: Joi.string().min(1).max(100).optional()
}).min(1);

const factorsSchema = Joi.array()
  .items(Joi.string().min(1).max(50))
  .min(1)
  .max(20);

const riskLevelSchema = Joi.string().valid('low', 'moderate', 'high');

// Validation middleware functions
const validateTextInput = (req, res, next) => {
  try {
    const { error, value } = textInputSchema.validate(req.body);
    
    if (error) {
      logger.warn('Text input validation failed', { 
        error: error.details[0].message,
        input: req.body 
      });
      
      return res.status(400).json({
        status: 'error',
        message: 'Invalid input data',
        details: error.details[0].message,
        expected: 'Object with health fields (age, smoker, exercise, diet) or text string'
      });
    }
    
    req.validatedBody = value;
    next();
  } catch (err) {
    logger.error('Validation error', { error: err.message });
    next(err);
  }
};

const validateImageInput = (req, res, next) => {
  try {
    // Check if file was uploaded
    if (!req.file) {
      return res.status(400).json({
        status: 'error',
        message: 'No image file provided',
        expected: 'Multipart form data with image field'
      });
    }

    // Validate file type
    const allowedMimes = [
      'image/jpeg',
      'image/jpg', 
      'image/png',
      'image/gif',
      'image/bmp',
      'image/tiff',
      'application/pdf'
    ];

    if (!allowedMimes.includes(req.file.mimetype)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid file type',
        details: `Received: ${req.file.mimetype}`,
        expected: 'JPEG, PNG, GIF, BMP, TIFF, or PDF files'
      });
    }

    // Validate file size (already handled by multer, but double-check)
    const maxSize = parseInt(process.env.MAX_FILE_SIZE) || 5242880; // 5MB
    if (req.file.size > maxSize) {
      return res.status(400).json({
        status: 'error',
        message: 'File too large',
        details: `File size: ${req.file.size} bytes`,
        expected: `Maximum size: ${maxSize} bytes`
      });
    }

    logger.info('Image validation passed', {
      filename: req.file.filename,
      mimetype: req.file.mimetype,
      size: req.file.size
    });

    next();
  } catch (err) {
    logger.error('Image validation error', { error: err.message });
    next(err);
  }
};

const validateAnswers = (req, res, next) => {
  try {
    const { error, value } = answersSchema.validate(req.body.answers || req.body);
    
    if (error) {
      logger.warn('Answers validation failed', { 
        error: error.details[0].message,
        input: req.body 
      });
      
      return res.status(400).json({
        status: 'error',
        message: 'Invalid answers data',
        details: error.details[0].message,
        expected: 'Object with at least one health field (age, smoker, exercise, diet)'
      });
    }
    
    req.validatedAnswers = value;
    next();
  } catch (err) {
    logger.error('Answers validation error', { error: err.message });
    next(err);
  }
};

const validateFactors = (req, res, next) => {
  try {
    const { error, value } = factorsSchema.validate(req.body.factors);
    
    if (error) {
      logger.warn('Factors validation failed', { 
        error: error.details[0].message,
        input: req.body.factors 
      });
      
      return res.status(400).json({
        status: 'error',
        message: 'Invalid factors data',
        details: error.details[0].message,
        expected: 'Array of factor strings (1-20 factors, each 1-50 characters)'
      });
    }
    
    req.validatedFactors = value;
    next();
  } catch (err) {
    logger.error('Factors validation error', { error: err.message });
    next(err);
  }
};

const validateRiskLevel = (req, res, next) => {
  try {
    const { error: riskError } = riskLevelSchema.validate(req.body.risk_level);
    const { error: factorsError } = factorsSchema.validate(req.body.factors);
    
    if (riskError) {
      logger.warn('Risk level validation failed', { 
        error: riskError.details[0].message,
        input: req.body.risk_level 
      });
      
      return res.status(400).json({
        status: 'error',
        message: 'Invalid risk level',
        details: riskError.details[0].message,
        expected: 'String value: low, moderate, or high'
      });
    }
    
    if (factorsError) {
      logger.warn('Risk factors validation failed', { 
        error: factorsError.details[0].message,
        input: req.body.factors 
      });
      
      return res.status(400).json({
        status: 'error',
        message: 'Invalid factors data',
        details: factorsError.details[0].message,
        expected: 'Array of factor strings'
      });
    }
    
    req.validatedRiskData = {
      risk_level: req.body.risk_level,
      factors: req.body.factors
    };
    
    next();
  } catch (err) {
    logger.error('Risk level validation error', { error: err.message });
    next(err);
  }
};

// Custom validation helpers
const sanitizeInput = (input) => {
  if (typeof input === 'string') {
    return input
      .trim()
      .replace(/[<>]/g, '') // Remove potential HTML tags
      .substring(0, 1000); // Limit length
  }
  return input;
};

const validateHealthField = (field, value) => {
  const validations = {
    age: (val) => {
      const num = parseInt(val);
      return !isNaN(num) && num >= 0 && num <= 120;
    },
    
    smoker: (val) => {
      if (typeof val === 'boolean') return true;
      if (typeof val === 'string') {
        const normalized = val.toLowerCase();
        return ['yes', 'no', 'true', 'false', 'current', 'former', 'never'].includes(normalized);
      }
      return false;
    },
    
    exercise: (val) => {
      return typeof val === 'string' && val.length > 0 && val.length <= 100;
    },
    
    diet: (val) => {
      return typeof val === 'string' && val.length > 0 && val.length <= 100;
    }
  };
  
  return validations[field] ? validations[field](value) : true;
};

const normalizeHealthData = (data) => {
  const normalized = {};
  
  for (const [key, value] of Object.entries(data)) {
    const cleanKey = key.toLowerCase().trim();
    const cleanValue = sanitizeInput(value);
    
    // Map field variations to standard names
    const fieldMappings = {
      'years': 'age',
      'yr': 'age',
      'smoking': 'smoker',
      'smoke': 'smoker',
      'activity': 'exercise',
      'workout': 'exercise',
      'physical': 'exercise',
      'eating': 'diet',
      'food': 'diet',
      'nutrition': 'diet'
    };
    
    const standardKey = fieldMappings[cleanKey] || cleanKey;
    
    // Normalize specific values
    if (standardKey === 'smoker' && typeof cleanValue === 'string') {
      const val = cleanValue.toLowerCase();
      normalized[standardKey] = ['yes', 'true', 'current'].includes(val);
    } else if (standardKey === 'age') {
      normalized[standardKey] = parseInt(cleanValue) || null;
    } else {
      normalized[standardKey] = cleanValue;
    }
  }
  
  return normalized;
};

export {
    validateTextInput,
    validateImageInput,
    validateAnswers,
    validateFactors,
    validateRiskLevel,
    sanitizeInput,
    validateHealthField,
    normalizeHealthData,
    textInputSchema,
    answersSchema,
    factorsSchema,
    riskLevelSchema
  };
  