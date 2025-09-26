import express from 'express';
import multer from 'multer';
import path from 'path';
import HealthProfileService from '../services/HealthProfileService.js';
import logger from '../utils/logger.js';
import fs from 'fs/promises';
import fsSync from 'fs';
import AIService from '../services/AIService.js';

const router = express.Router();
const healthService = new HealthProfileService();

// Ensure uploads directory exists
const uploadsDir = path.join('uploads');
if (!fsSync.existsSync(uploadsDir)) {
  fsSync.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|pdf/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image and PDF files are allowed'));
    }
  }
});

/**
 * @swagger
 * /health/status:
 *   get:
 *     summary: Health check endpoint
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service is up and running
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 service:
 *                   type: string
 *                   example: health-profile-service
 *                 version:
 *                   type: string
 *                   example: 1.0.0
 */
router.get('/status', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'health-profile-service',
    version: '1.0.0'
  });
});

/**
 * @swagger
 * /health/process/form:
 *   post:
 *     summary: Process health form data only (no file upload)
 *     tags: [Health]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userId
 *             properties:
 *               userId:
 *                 type: string
 *                 description: User ID
 *     responses:
 *       200:
 *         description: Successfully processed health form data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *       400:
 *         description: Invalid request data
 *       500:
 *         description: Server error during processing
 */
router.post('/process/form', async (req, res, next) => {
  try {
    const formData = req.body;
    
    // Validate required fields
    if (!formData.userId) {
      return res.status(400).json({
        success: false,
        error: 'userId is required'
      });
    }

    const result = await healthService.processHealthForm(formData);
    
    // Save the profile
    try {
      await healthService.saveHealthProfile(formData.userId, result);
      logger.info(`Successfully saved health profile for user ${formData.userId}`);
    } catch (saveError) {
      logger.error('Failed to save health profile', {
        userId: formData.userId,
        error: saveError.message,
        stack: process.env.NODE_ENV === 'development' ? saveError.stack : undefined
      });
      // Continue with the response even if save fails
    }

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    logger.error('Error processing health form data', { 
      error: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
    next(error);
  }
});

/**
 * @swagger
 * /health/process/file:
 *   post:
 *     summary: Process health report file only (no form data)
 *     tags: [Health]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               healthReport:
 *                 type: string
 *                 format: binary
 *                 description: Health report file to process
 *     responses:
 *       200:
 *         description: Successfully processed health report file
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *       400:
 *         description: Invalid file type or no file provided
 *       500:
 *         description: Server error during processing
 */
router.post('/process/file', upload.single('healthReport'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file uploaded. Please upload a health report file.'
      });
    }

    const formData = {
      healthReportImage: req.file,
      _skipFieldValidation: true
    };

    const result = await healthService.processHealthForm(formData);
    
    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    logger.error('Error processing health report file', { 
      error: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
    next(error);
  }
});
/**
 * @swagger
 * /health/process:
 *   post:
 *     summary: Process complete health form submission with file
 *     tags: [Health]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               userId:
 *                 type: string
 *                 example: test-user-456
 *               age:
 *                 type: integer
 *                 example: 45
 *               gender:
 *                 type: string
 *                 enum: [male, female, other]
 *                 example: male
 *               height:
 *                 type: integer
 *                 example: 180
 *               weight:
 *                 type: integer
 *                 example: 85
 *               bloodPressure:
 *                 type: string
 *                 example: "130/85"
 *               smoker:
 *                 type: boolean
 *                 example: true
 *               exerciseFrequency:
 *                 type: string
 *                 example: rarely
 *               diet:
 *                 type: string
 *                 example: unhealthy
 *               healthReport:
 *                 type: string
 *                 format: binary
 *                 description: Health report file to process
 *     responses:
 *       200:
 *         description: Successfully processed health form submission
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *       400:
 *         description: Invalid request data
 *       500:
 *         description: Server error during processing
 */

router.post('/process', upload.single('healthReport'), async (req, res, next) => {
  try {
    const formData = {
      ...req.body,
      healthReportImage: req.file
    };

    const result = await healthService.processHealthForm(formData);
    
    // Save the profile if userId is provided
    if (req.body.userId) {
      try {
        await healthService.saveHealthProfile(req.body.userId, result);
        logger.info(`Successfully saved health profile for user ${req.body.userId}`);
      } catch (saveError) {
        logger.error('Failed to save health profile', {
          userId: req.body.userId,
          error: saveError.message,
          stack: process.env.NODE_ENV === 'development' ? saveError.stack : undefined
        });
        // Continue with the response even if save fails
      }
    }

    res.json({
      success: true,
      data: result
    });

  } catch (error) {
    logger.error('Error processing health form', { 
      error: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
    next(error);
  }
});

/**
 * @swagger
 * /health/profile/{id}:
 *   get:
 *     summary: Get health profile by ID
 *     tags: [Health]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: User ID
 *     responses:
 *       200:
 *         description: Successfully retrieved health profile
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *       404:
 *         description: Profile not found
 *       500:
 *         description: Server error during retrieval
 */
router.get('/profile/:id', async (req, res, next) => {
  try {
    const profileDir = path.join('data', 'profiles');
    
    // Check if directory exists
    try {
      await fs.access(profileDir);
    } catch (dirError) {
      if (dirError.code === 'ENOENT') {
        await fs.mkdir(profileDir, { recursive: true });
        logger.info(`Created profiles directory at ${profileDir}`);
        
        return res.status(404).json({
          success: false,
          error: 'No profiles found for this user'
        });
      }
      throw dirError;
    }

    const files = await fs.readdir(profileDir);
    const userFiles = files.filter(f => f.startsWith(`health_profile_${req.params.id}_`));

    if (userFiles.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No profiles found for this user'
      });
    }

    const latestFile = userFiles.sort().reverse()[0];
    const profileData = JSON.parse(await fs.readFile(path.join(profileDir, latestFile), 'utf-8'));

    res.json({
      success: true,
      data: profileData
    });

  } catch (error) {
    logger.error('Error fetching health profile', { 
      profileId: req.params.id,
      error: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
    
    const statusCode = error.code === 'ENOENT' ? 404 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.code === 'ENOENT' ? 'Profile not found' : 'Failed to fetch profile'
    });
  }
});

/**
 * @swagger
 * /health/ask:
 *   post:
 *     summary: Ask health-related questions
 *     tags: [Health]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - question
 *             properties:
 *               question:
 *                 type: string
 *                 description: Health-related question
 *               healthData:
 *                 type: object
 *                 description: Additional health data
 *     responses:
 *       200:
 *         description: Successfully answered health question
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *       400:
 *         description: Invalid request data
 *       500:
 *         description: Server error during processing
 */
router.post('/ask', async (req, res, next) => {
  try {
    const { question, healthData = {} } = req.body;
    
    if (!question) {
      return res.status(400).json({
        success: false,
        error: 'Question is required'
      });
    }

    // Get response from AI service with the provided health data
    const response = await AIService.askHealthQuestion(question, healthData);
    
    res.json({
      success: true,
      data: {
        question,
        ...response,
        hasHealthData: Object.keys(healthData).length > 0
      }
    });
    
  } catch (error) {
    logger.error('Error processing health question', { 
      error: error.message,
      question: req.body.question,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
    
    const statusCode = error.message.includes('not initialized') ? 503 : 500;
    res.status(statusCode).json({
      success: false,
      error: error.message || 'Failed to process your question.'
    });
  }
});

// Add these new routes to your healthRoutes.js file

/**
 * @swagger
 * /health/parse:
 *   post:
 *     summary: Parse health input (text or image)
 *     tags: [Health]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               healthReport:
 *                 type: string
 *                 format: binary
 *                 description: Health report file to process
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - input
 *             properties:
 *               input:
 *                 type: string
 *                 description: Text input to process
 *     responses:
 *       200:
 *         description: Successfully parsed health input
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 step:
 *                   type: integer
 *                   example: 1
 *                 data:
 *                   type: object
 *       400:
 *         description: Invalid request data
 *       500:
 *         description: Server error during processing
 */
router.post('/parse', upload.single('healthReport'), async (req, res, next) => {
    try {
      let input, isImage = false;
      
      if (req.file) {
        // Handle image/PDF input
        input = req.file;
        isImage = true;
      } else if (req.body.input) {
        // Handle text/JSON input
        input = req.body.input;
        isImage = false;
      } else {
        return res.status(400).json({
          success: false,
          error: 'Either file upload or text input is required'
        });
      }
  
      const result = await healthService.parseHealthInput(input, isImage);
      
      res.json({
        success: true,
        step: 1,
        data: result
      });
  
    } catch (error) {
      logger.error('Error in step 1 - parsing', { 
        error: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      });
      next(error);
    }
  });
  
  /**
   * @swagger
   * /health/extract-factors:
   *   post:
   *     summary: Extract risk factors
   *     tags: [Health]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - answers
   *             properties:
   *               answers:
   *                 type: object
   *                 description: Answers to health questions
   *     responses:
   *       200:
   *         description: Successfully extracted risk factors
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 step:
   *                   type: integer
   *                   example: 2
   *                 data:
   *                   type: object
   *       400:
   *         description: Invalid request data
   *       500:
   *         description: Server error during processing
   */
  router.post('/extract-factors', async (req, res, next) => {
    try {
      const { answers } = req.body;
      
      if (!answers) {
        return res.status(400).json({
          success: false,
          error: 'answers object is required'
        });
      }
  
      const result = await healthService.extractHealthRiskFactors(answers);
      
      res.json({
        success: true,
        step: 2,
        data: result
      });
  
    } catch (error) {
      logger.error('Error in step 2 - factor extraction', { 
        error: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      });
      next(error);
    }
  });
  
  /**
   * @swagger
   * /health/classify-risk:
   *   post:
   *     summary: Classify risk
   *     tags: [Health]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - answers
   *               - factors
   *             properties:
   *               answers:
   *                 type: object
   *                 description: Answers to health questions
   *               factors:
   *                 type: object
   *                 description: Extracted risk factors
   *     responses:
   *       200:
   *         description: Successfully classified risk
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 step:
   *                   type: integer
   *                   example: 3
   *                 data:
   *                   type: object
   *       400:
   *         description: Invalid request data
   *       500:
   *         description: Server error during processing
   */
  router.post('/classify-risk', async (req, res, next) => {
    try {
      const { answers, factors } = req.body;
      
      if (!answers || !factors) {
        return res.status(400).json({
          success: false,
          error: 'Both answers and factors are required'
        });
      }
  
      const result = await healthService.classifyHealthRisk(answers, factors);
      
      res.json({
        success: true,
        step: 3,
        data: result
      });
  
    } catch (error) {
      logger.error('Error in step 3 - risk classification', { 
        error: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      });
      next(error);
    }
  });
  
  /**
   * @swagger
   * /health/recommend:
   *   post:
   *     summary: Generate recommendations
   *     tags: [Health]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required:
   *               - risk_level
   *               - factors
   *             properties:
   *               risk_level:
   *                 type: string
   *                 description: Classified risk level
   *               factors:
   *                 type: object
   *                 description: Extracted risk factors
   *               score:
   *                 type: integer
   *                 description: Risk score
   *     responses:
   *       200:
   *         description: Successfully generated recommendations
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 step:
   *                   type: integer
   *                   example: 4
   *                 data:
   *                   type: object
   *       400:
   *         description: Invalid request data
   *       500:
   *         description: Server error during processing
   */
  router.post('/recommend', async (req, res, next) => {
    try {
      const { risk_level, factors, score } = req.body;
      
      if (!risk_level || !factors) {
        return res.status(400).json({
          success: false,
          error: 'risk_level and factors are required'
        });
      }
  
      const result = await healthService.generateHealthRecommendations(risk_level, factors, score);
      
      res.json({
        success: true,
        step: 4,
        data: result
      });
  
    } catch (error) {
      logger.error('Error in step 4 - recommendations', { 
        error: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      });
      next(error);
    }
  });
  
 /**
 * @swagger
 * /health/process-steps:
 *   post:
 *     summary: Complete step-by-step processing (accepts either JSON input or file upload)
 *     tags: [Health]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - input
 *             properties:
 *               input:
 *                 type: object
 *                 description: Structured health input data
 *                 properties:
 *                   age:
 *                     type: integer
 *                     example: 42
 *                   smoker:
 *                     type: boolean
 *                     example: true
 *                   exercise:
 *                     type: string
 *                     example: rarely
 *                   diet:
 *                     type: string
 *                     example: high sugar
 *                   gender:
 *                     type: string
 *                     example: male
 *                   height:
 *                     type: integer
 *                     example: 175
 *                   weight:
 *                     type: integer
 *                     example: 80
 *                   bloodPressure:
 *                     type: string
 *                     example: "140/90"
 *                   cholesterol:
 *                     type: string
 *                     example: high
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               healthReport:
 *                 type: string
 *                 format: binary
 *                 description: Health report file to process
 *     responses:
 *       200:
 *         description: Successfully completed step-by-step processing
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *       400:
 *         description: Invalid request data
 *       500:
 *         description: Server error during processing
 */

  router.post('/process-steps', upload.single('healthReport'), async (req, res, next) => {
    try {
      let input, isImage = false;
      
      if (req.file) {
        input = req.file;
        isImage = true;
      } else if (req.body.input) {
        input = req.body.input;
        isImage = false;
      } else {
        return res.status(400).json({
          success: false,
          error: 'Either file upload or text input is required'
        });
      }
  
      const result = await healthService.processHealthFormBySteps(input, isImage);
      
      res.json({
        success: true,
        data: result
      });
  
    } catch (error) {
      logger.error('Error in complete step processing', { 
        error: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      });
      next(error);
    }
  });
  
  /**
   * @swagger
   * /health/test-specification:
   *   get:
   *     summary: Test endpoint with specification examples
   *     tags: [Health]
   *     responses:
   *       200:
   *         description: Successfully tested with specification examples
   *         content:
   *           application/json:
   *             schema:
   *               type: object
   *               properties:
   *                 success:
   *                   type: boolean
   *                   example: true
   *                 message:
   *                   type: string
   *                   example: Specification compliance test
   *                 input:
   *                   type: object
   *                 output:
   *                   type: object
   *       500:
   *         description: Server error during testing
   */
  router.get('/test-specification', async (req, res, next) => {
    try {
      // Test with specification example
      const testInput = {
        age: 42,
        smoker: true,
        exercise: "rarely",
        diet: "high sugar"
      };
  
      const result = await healthService.processHealthFormBySteps(testInput, false);
      
      res.json({
        success: true,
        message: 'Specification compliance test',
        input: testInput,
        output: result
      });
  
    } catch (error) {
      logger.error('Error in specification test', { 
        error: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      });
      next(error);
    }
  });
  
// Error handling middleware for file uploads
router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      error: `File upload error: ${err.message}`
    });
  } else if (err) {
    return res.status(500).json({
      success: false,
      error: err.message || 'An error occurred during file upload'
    });
  }
  next();
});

export default router;
