// import AIService from './AIService.js';
// import OCRService from './OCRService.js';
// import logger from '../utils/logger.js';
// import path from 'path';
// import fs from 'fs/promises';
// import { exec } from 'child_process';
// import { promisify } from 'util';

// const execAsync = promisify(exec);

// export default class HealthProfileService {
//   constructor() {
//     this.aiService = AIService;
//     this.ocrService = OCRService;
//     this.isOCRInitialized = false;
//     this.initializeServices();
//   }

//   async initializeServices() {
//     try {
//       // Initialize OCR service with error handling
//       if (this.ocrService && typeof this.ocrService.initialize === 'function') {
//         await this.ocrService.initialize();
//         this.isOCRInitialized = true;
//         logger.info('OCR service initialized successfully');
//       } else {
//         logger.warn('OCR service not available or initialize method missing');
//       }
//     } catch (error) {
//       logger.error('Failed to initialize OCR service', { error: error.message });
//       this.isOCRInitialized = false;
//     }
//   }

//   async convertPdfToImage(pdfPath, outputDir) {
//     try {
//       // Ensure output directory exists
//       await fs.mkdir(outputDir, { recursive: true });
      
//       const outputPath = path.join(outputDir, 'page_%d.png');
//       await execAsync(`pdftoppm -png "${pdfPath}" "${outputDir}/page"`);
      
//       // Get list of generated images
//       const files = await fs.readdir(outputDir);
//       return files
//         .filter(file => file.endsWith('.png'))
//         .map(file => path.join(outputDir, file));
//     } catch (error) {
//       logger.error('Error converting PDF to images', { error: error.message });
//       throw new Error('Failed to process PDF file. Please ensure pdftoppm is installed.');
//     }
//   }

//   async processHealthForm(formData) {
//     try {
//       // Skip field validation for file uploads
//       if (!formData._skipFieldValidation) {
//         const requiredFields = ['age', 'gender', 'height', 'weight'];
//         const missingFields = requiredFields.filter(field => !formData[field]);
        
//         if (missingFields.length > requiredFields.length / 2) {
//           return {
//             status: 'incomplete_profile',
//             reason: '>50% fields missing',
//             missing_fields: missingFields
//           };
//         }
//       }

//       const healthData = {
//         age: parseInt(formData.age, 10),
//         gender: formData.gender,
//         height: parseFloat(formData.height),
//         weight: parseFloat(formData.weight),
//         bloodPressure: formData.bloodPressure,
//         cholesterol: formData.cholesterol,
//         smoker: formData.smoker === 'true',
//         exerciseFrequency: formData.exerciseFrequency,
//         diet: formData.diet,
//         familyHistory: formData.familyHistory,
//         existingConditions: formData.existingConditions || []
//       };

//       // Process health report if provided
//       if (formData.healthReportImage) {
//         try {
//           const imagePath = path.join('uploads', formData.healthReportImage.filename);
//           let extractedText = '';

//           // Check if OCR is available
//           if (!this.isOCRInitialized || !this.ocrService || typeof this.ocrService.extractTextFromImage !== 'function') {
//             logger.warn('OCR service not available, skipping text extraction');
//             healthData.extractedReport = 'OCR service unavailable - manual review required';
//           } else {
//             // Handle PDF files
//             if (formData.healthReportImage.mimetype === 'application/pdf') {
//               try {
//                 const outputDir = path.join('uploads', 'converted', path.basename(imagePath, '.pdf'));
//                 const imageFiles = await this.convertPdfToImage(imagePath, outputDir);
                
//                 // Process each page
//                 for (const imgFile of imageFiles) {
//                   const pageText = await this.ocrService.extractTextFromImage(imgFile);
//                   extractedText += `\n\n--- Page ${path.basename(imgFile)} ---\n${pageText}`;
//                 }
//               } catch (pdfError) {
//                 logger.error('Error processing PDF file', { error: pdfError.message });
//                 extractedText = 'PDF processing failed - manual review required';
//               }
//             } else {
//               // Handle regular images
//               try {
//                 extractedText = await this.ocrService.extractTextFromImage(imagePath);
//               } catch (imageError) {
//                 logger.error('Error processing image file', { error: imageError.message });
//                 extractedText = 'Image processing failed - manual review required';
//               }
//             }

//             if (extractedText && extractedText.trim()) {
//               healthData.extractedReport = extractedText;
              
//               // Try to parse health data with AI if available
//               if (this.aiService && typeof this.aiService.parseHealthData === 'function') {
//                 try {
//                   const parsedData = await this.aiService.parseHealthData(extractedText);
//                   Object.assign(healthData, parsedData);
//                 } catch (aiError) {
//                   logger.warn('AI parsing failed, using manual data only', { error: aiError.message });
//                 }
//               }
//             }
//           }
//         } catch (error) {
//           logger.error('Error processing health report', { 
//             error: error.message,
//             stack: error.stack
//           });
//           healthData.extractedReport = 'Report processing failed - manual review required';
//           // Continue with the rest of the processing even if OCR fails
//         }
//       }

//       // Calculate basic health metrics
//       const bmi = this.calculateBMI(healthData.height, healthData.weight);
      
//       // Get risk factors with fallback
//       let riskFactors = [];
//       try {
//         if (this.aiService && typeof this.aiService.extractRiskFactors === 'function') {
//           const riskResult = await this.aiService.extractRiskFactors(healthData);
//           riskFactors = riskResult.riskFactors || riskResult || [];
//         } else {
//           riskFactors = this.getBasicRiskFactors(healthData);
//         }
//       } catch (error) {
//         logger.warn('AI risk factor extraction failed, using basic analysis', { error: error.message });
//         riskFactors = this.getBasicRiskFactors(healthData);
//       }
      
//       // Calculate basic risk score
//       const basicScore = this.calculateBasicRiskScore(healthData, riskFactors);
      
//       // Enhance risk assessment with AI if available
//       let enhancedAssessment = { adjustedScore: basicScore, confidence: 0.5 };
//       try {
//         if (this.aiService && typeof this.aiService.enhanceRiskAssessment === 'function') {
//           enhancedAssessment = await this.aiService.enhanceRiskAssessment(basicScore, healthData);
//         }
//       } catch (error) {
//         logger.warn('AI risk assessment enhancement failed, using basic score', { error: error.message });
//       }
      
//       // Generate recommendations with fallback
//       let recommendations = [];
//       let nextSteps = [];
//       try {
//         if (this.aiService && typeof this.aiService.generateRecommendations === 'function') {
//           const recResult = await this.aiService.generateRecommendations(
//             enhancedAssessment.adjustedScore || basicScore,
//             riskFactors
//           );
//           recommendations = recResult.recommendations || recResult || [];
//           nextSteps = recResult.nextSteps || [];
//         } else {
//           const fallbackRecs = this.getBasicRecommendations(basicScore, riskFactors);
//           recommendations = fallbackRecs.recommendations;
//           nextSteps = fallbackRecs.nextSteps;
//         }
//       } catch (error) {
//         logger.warn('AI recommendation generation failed, using basic recommendations', { error: error.message });
//         const fallbackRecs = this.getBasicRecommendations(basicScore, riskFactors);
//         recommendations = fallbackRecs.recommendations;
//         nextSteps = fallbackRecs.nextSteps;
//       }

//       return {
//         ...healthData,
//         bmi,
//         riskFactors,
//         riskScore: enhancedAssessment.adjustedScore || basicScore,
//         riskConfidence: enhancedAssessment.confidence || 0.5,
//         recommendations,
//         nextSteps,
//         timestamp: new Date().toISOString()
//       };
//     } catch (error) {
//       logger.error('Error processing health form', { 
//         error: error.message,
//         stack: error.stack
//       });
//       throw error;
//     }
//   }

//   getBasicRiskFactors(healthData) {
//     const riskFactors = [];
    
//     if (healthData.age >= 60) {
//       riskFactors.push('Advanced age (60+)');
//     } else if (healthData.age >= 40) {
//       riskFactors.push('Middle age (40+)');
//     }

//     const bmi = this.calculateBMI(healthData.height, healthData.weight);
//     if (bmi >= 30) {
//       riskFactors.push('Obesity (BMI ≥ 30)');
//     } else if (bmi >= 25) {
//       riskFactors.push('Overweight (BMI 25-29.9)');
//     } else if (bmi < 18.5) {
//       riskFactors.push('Underweight (BMI < 18.5)');
//     }

//     if (healthData.bloodPressure) {
//       const [systolic, diastolic] = healthData.bloodPressure.split('/').map(Number);
//       if (systolic >= 140 || diastolic >= 90) {
//         riskFactors.push('High blood pressure (Stage 2 Hypertension)');
//       } else if (systolic >= 120 || diastolic >= 80) {
//         riskFactors.push('Elevated blood pressure (Stage 1 Hypertension)');
//       }
//     }

//     if (healthData.smoker) {
//       riskFactors.push('Smoking');
//     }

//     if (healthData.exerciseFrequency === 'never') {
//       riskFactors.push('Sedentary lifestyle');
//     }

//     if (healthData.diet === 'unhealthy') {
//       riskFactors.push('Poor diet');
//     }

//     if (healthData.existingConditions && healthData.existingConditions.length > 0) {
//       riskFactors.push(`Existing medical conditions (${healthData.existingConditions.length})`);
//     }

//     return riskFactors;
//   }

//   getBasicRecommendations(riskScore, riskFactors) {
//     const recommendations = [];
//     const nextSteps = [];

//     if (riskScore >= 70) {
//       recommendations.push('Immediate medical consultation recommended due to high risk factors');
//       recommendations.push('Comprehensive health screening and blood work');
//       nextSteps.push('Schedule appointment with primary care physician within 1 week');
//       nextSteps.push('Consider specialist consultations as recommended by doctor');
//     } else if (riskScore >= 50) {
//       recommendations.push('Regular medical check-ups and monitoring recommended');
//       recommendations.push('Focus on lifestyle modifications to reduce risk factors');
//       nextSteps.push('Schedule routine check-up within 1 month');
//       nextSteps.push('Implement gradual lifestyle changes');
//     } else {
//       recommendations.push('Maintain healthy lifestyle habits');
//       recommendations.push('Regular preventive care and screenings');
//       nextSteps.push('Annual health check-up');
//       nextSteps.push('Continue current healthy practices');
//     }

//     // Add specific recommendations based on risk factors
//     if (riskFactors.some(rf => rf.includes('BMI'))) {
//       recommendations.push('Weight management through balanced diet and regular exercise');
//     }

//     if (riskFactors.some(rf => rf.includes('blood pressure'))) {
//       recommendations.push('Monitor blood pressure regularly and consider dietary changes');
//     }

//     if (riskFactors.some(rf => rf.includes('Smoking'))) {
//       recommendations.push('Smoking cessation program strongly recommended');
//       nextSteps.push('Consult healthcare provider about smoking cessation aids');
//     }

//     if (riskFactors.some(rf => rf.includes('Sedentary'))) {
//       recommendations.push('Increase physical activity gradually - aim for 150 minutes moderate exercise weekly');
//     }

//     // Default recommendations
//     recommendations.push('Maintain a balanced diet rich in fruits, vegetables, and whole grains');
//     recommendations.push('Stay hydrated and get adequate sleep (7-9 hours nightly)');
//     recommendations.push('Manage stress through relaxation techniques or meditation');

//     return { recommendations, nextSteps };
//   }

//   calculateBMI(height, weight) {
//     // Height in meters, weight in kg
//     const heightInMeters = height / 100;
//     return weight / (heightInMeters * heightInMeters);
//   }

//   async identifyRiskFactors(healthData) {
//     try {
//       if (this.aiService && typeof this.aiService.extractRiskFactors === 'function') {
//         return await this.aiService.extractRiskFactors(healthData);
//       } else {
//         return this.getBasicRiskFactors(healthData);
//       }
//     } catch (error) {
//       logger.error('Error identifying risk factors', { error: error.message });
//       return this.getBasicRiskFactors(healthData);
//     }
//   }

//   calculateBasicRiskScore(healthData, riskFactors = []) {
//     let score = 0;
    
//     // Age factor
//     if (healthData.age >= 60) score += 30;
//     else if (healthData.age >= 40) score += 20;
//     else if (healthData.age >= 20) score += 10;

//     // BMI factor
//     const bmi = this.calculateBMI(healthData.height, healthData.weight);
//     if (bmi >= 30) score += 25;
//     else if (bmi >= 25) score += 15;
//     else if (bmi < 18.5) score += 10;

//     // Blood pressure
//     if (healthData.bloodPressure) {
//       const [systolic, diastolic] = healthData.bloodPressure.split('/').map(Number);
//       if (systolic >= 140 || diastolic >= 90) score += 20;
//       else if (systolic >= 120 || diastolic >= 80) score += 10;
//     }

//     // Lifestyle factors
//     if (healthData.smoker) score += 20;
//     if (healthData.exerciseFrequency === 'never') score += 15;
//     if (healthData.diet === 'unhealthy') score += 10;

//     // Existing conditions
//     if (healthData.existingConditions && healthData.existingConditions.length > 0) {
//       score += healthData.existingConditions.length * 10;
//     }

//     // Additional risk factors from AI
//     if (riskFactors && riskFactors.length > 0) {
//       score += riskFactors.length * 5;
//     }

//     // Cap the score at 100
//     return Math.min(100, Math.max(0, score));
//   }

//   async generateRecommendations(riskScore, riskFactors = []) {
//     try {
//       if (this.aiService && typeof this.aiService.generateRecommendations === 'function') {
//         return await this.aiService.generateRecommendations(riskScore, riskFactors);
//       } else {
//         return this.getBasicRecommendations(riskScore, riskFactors);
//       }
//     } catch (error) {
//       logger.error('Error generating recommendations', { error: error.message });
//       return this.getBasicRecommendations(riskScore, riskFactors);
//     }
//   }

//   async validateHealthData(healthData) {
//     try {
//       if (this.aiService && typeof this.aiService.validateHealthData === 'function') {
//         return await this.aiService.validateHealthData(healthData);
//       } else {
//         return this.performBasicValidation(healthData);
//       }
//     } catch (error) {
//       logger.error('Error validating health data', { error: error.message });
//       return this.performBasicValidation(healthData);
//     }
//   }

//   performBasicValidation(healthData) {
//     const issues = [];
    
//     if (!healthData.age || healthData.age < 1 || healthData.age > 150) {
//       issues.push('Age must be between 1 and 150');
//     }
    
//     if (!healthData.height || healthData.height < 50 || healthData.height > 300) {
//       issues.push('Height must be between 50cm and 300cm');
//     }
    
//     if (!healthData.weight || healthData.weight < 1 || healthData.weight > 500) {
//       issues.push('Weight must be between 1kg and 500kg');
//     }
    
//     if (!['male', 'female', 'other'].includes(healthData.gender)) {
//       issues.push('Gender must be male, female, or other');
//     }

//     return { isValid: issues.length === 0, issues };
//   }

//   async saveHealthProfile(userId, profileData) {
//     try {
//       const profileDir = path.join('data', 'profiles');
//       logger.debug('Attempting to save profile', { userId, profileDir });
      
//       // Ensure directory exists
//       try {
//         await fs.access(profileDir);
//         logger.debug('Profile directory exists', { profileDir });
//       } catch (dirError) {
//         if (dirError.code === 'ENOENT') {
//           logger.debug('Creating profile directory', { profileDir });
//           await fs.mkdir(profileDir, { recursive: true });
//           logger.info(`Created profiles directory at ${profileDir}`);
//         } else {
//           logger.error('Error accessing profile directory', { error: dirError });
//           throw dirError;
//         }
//       }
      
//       const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
//       const fileName = `health_profile_${userId}_${timestamp}.json`;
//       const filePath = path.join(profileDir, fileName);
      
//       logger.debug('Attempting to write profile file', { filePath });
//       const dataToSave = JSON.stringify(profileData, null, 2);
//       logger.debug('Data to save:', { dataLength: dataToSave.length });
      
//       await fs.writeFile(filePath, dataToSave);
//       logger.info(`Saved health profile for user ${userId} at ${filePath}`);
      
//       // Verify file was written
//       try {
//         const stats = await fs.stat(filePath);
//         logger.debug('File stats after write:', { size: stats.size });
//       } catch (statError) {
//         logger.error('Failed to verify file after write', { error: statError });
//       }
      
//       return { success: true, filePath };
//     } catch (error) {
//       logger.error('Error saving health profile', { 
//         userId,
//         error: error.message,
//         stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
//         profileDataKeys: Object.keys(profileData || {})
//       });
//       throw new Error('Failed to save health profile: ' + error.message);
//     }
//   }
// }



import AIService from './AIService.js';
import OCRService from './OCRService.js';
import PDFConverterService from './PDFConverterService.js';
import logger from '../utils/logger.js';
import path from 'path';
import fs from 'fs/promises';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

export default class HealthProfileService {
  constructor() {
    this.aiService = AIService;
    this.ocrService = OCRService;
    this.pdfConverter = PDFConverterService;
    this.isOCRInitialized = false;
    this.initializeServices();
  }

  async initializeServices() {
    try {
      // Initialize OCR service with proper error handling
      if (this.ocrService && typeof this.ocrService.initialize === 'function') {
        await this.ocrService.initialize();
        this.isOCRInitialized = true;
        logger.info('OCR service initialized successfully');
      } else if (this.ocrService) {
        // If OCR service exists but doesn't need initialization
        this.isOCRInitialized = true;
        logger.info('OCR service ready (no initialization required)');
      } else {
        logger.warn('OCR service not available');
        this.isOCRInitialized = false;
      }
    } catch (error) {
      logger.error('Failed to initialize OCR service', { error: error.message });
      this.isOCRInitialized = false;
    }
  }

  async convertPdfToImage(pdfPath, outputDir) {
    try {
      // First try using the PDF converter service (pdf2pic)
      if (this.pdfConverter && this.pdfConverter.isReady()) {
        logger.info('Using PDF converter service');
        return await this.pdfConverter.convertPdfToImages(pdfPath, outputDir);
      }
    } catch (error) {
      logger.warn('PDF converter service failed, trying system pdftoppm', { error: error.message });
    }

    // Fallback to system pdftoppm
    try {
      // Ensure output directory exists
      await fs.mkdir(outputDir, { recursive: true });
      
      // Use pdftoppm to convert PDF to images
      const baseName = path.basename(pdfPath, '.pdf');
      const outputPrefix = path.join(outputDir, baseName);
      
      // Convert PDF to PNG images
      await execAsync(`pdftoppm -png "${pdfPath}" "${outputPrefix}"`);
      
      // Get list of generated images
      const files = await fs.readdir(outputDir);
      const imageFiles = files
        .filter(file => file.startsWith(baseName) && file.endsWith('.png'))
        .sort() // Sort to maintain page order
        .map(file => path.join(outputDir, file));
      
      logger.info(`Converted PDF to ${imageFiles.length} images using pdftoppm`, { imageFiles });
      return imageFiles;
    } catch (error) {
      logger.error('Error converting PDF to images with pdftoppm', { 
        error: error.message,
        pdfPath,
        outputDir
      });
      
      // Try alternative method using different flags
      try {
        const baseName = path.basename(pdfPath, '.pdf');
        const outputPrefix = path.join(outputDir, baseName);
        await execAsync(`pdftoppm -f 1 -png "${pdfPath}" "${outputPrefix}"`);
        
        const files = await fs.readdir(outputDir);
        const imageFiles = files
          .filter(file => file.startsWith(baseName) && file.endsWith('.png'))
          .sort()
          .map(file => path.join(outputDir, file));
        
        if (imageFiles.length > 0) {
          logger.info(`PDF conversion successful with alternative pdftoppm method`, { imageFiles });
          return imageFiles;
        }
      } catch (altError) {
        logger.error('Alternative PDF conversion also failed', { error: altError.message });
      }
      
      throw new Error(`Failed to process PDF file: ${error.message}. Please ensure either pdf2pic npm package is installed or pdftoppm system utility is available.`);
    }
  }

  async processHealthForm(formData) {
    try {
      // Skip field validation for file uploads
      if (!formData._skipFieldValidation) {
        const requiredFields = ['age', 'gender', 'height', 'weight'];
        const missingFields = requiredFields.filter(field => !formData[field]);
        
        if (missingFields.length > requiredFields.length / 2) {
          return {
            status: 'incomplete_profile',
            reason: '>50% fields missing',
            missing_fields: missingFields
          };
        }
      }

      const healthData = {
        age: parseInt(formData.age, 10),
        gender: formData.gender,
        height: parseFloat(formData.height),
        weight: parseFloat(formData.weight),
        bloodPressure: formData.bloodPressure,
        cholesterol: formData.cholesterol,
        smoker: formData.smoker === 'true',
        exerciseFrequency: formData.exerciseFrequency,
        diet: formData.diet,
        familyHistory: formData.familyHistory,
        existingConditions: formData.existingConditions || []
      };

      // Process health report if provided
      if (formData.healthReportImage) {
        await this.processHealthReport(formData.healthReportImage, healthData);
      }

      // Calculate basic health metrics
      const bmi = this.calculateBMI(healthData.height, healthData.weight);
      
      // Get risk factors with fallback
      let riskFactors = [];
      try {
        if (this.aiService && this.aiService.isReady() && typeof this.aiService.extractRiskFactors === 'function') {
          const riskResult = await this.aiService.extractRiskFactors(healthData);
          riskFactors = riskResult.riskFactors || [];
          logger.info('AI risk factors extracted', { riskFactors });
        } else {
          riskFactors = this.getBasicRiskFactors(healthData);
          logger.info('Using basic risk factors', { riskFactors });
        }
      } catch (error) {
        logger.warn('AI risk factor extraction failed, using basic analysis', { error: error.message });
        riskFactors = this.getBasicRiskFactors(healthData);
      }
      
      // Calculate basic risk score
      const basicScore = this.calculateBasicRiskScore(healthData, riskFactors);
      
      // Enhance risk assessment with AI if available
      let enhancedAssessment = { adjustedScore: basicScore, confidence: 0.5 };
      try {
        if (this.aiService && this.aiService.isReady() && typeof this.aiService.enhanceRiskAssessment === 'function') {
          enhancedAssessment = await this.aiService.enhanceRiskAssessment(basicScore, healthData);
          logger.info('AI risk assessment enhanced', { enhancedAssessment });
        }
      } catch (error) {
        logger.warn('AI risk assessment enhancement failed, using basic score', { error: error.message });
      }
      
      // Generate recommendations with fallback
      let recommendations = [];
      let nextSteps = [];
      try {
        if (this.aiService && this.aiService.isReady() && typeof this.aiService.generateRecommendations === 'function') {
          const recResult = await this.aiService.generateRecommendations(
            enhancedAssessment.adjustedScore || basicScore,
            riskFactors
          );
          recommendations = recResult.recommendations || [];
          nextSteps = recResult.nextSteps || [];
          logger.info('AI recommendations generated', { recommendations, nextSteps });
        } else {
          const fallbackRecs = this.getBasicRecommendations(basicScore, riskFactors);
          recommendations = fallbackRecs.recommendations;
          nextSteps = fallbackRecs.nextSteps;
          logger.info('Using basic recommendations', { recommendations, nextSteps });
        }
      } catch (error) {
        logger.warn('AI recommendation generation failed, using basic recommendations', { error: error.message });
        const fallbackRecs = this.getBasicRecommendations(basicScore, riskFactors);
        recommendations = fallbackRecs.recommendations;
        nextSteps = fallbackRecs.nextSteps;
      }

      const result = {
        ...healthData,
        bmi,
        riskFactors,
        riskScore: enhancedAssessment.adjustedScore || basicScore,
        riskConfidence: enhancedAssessment.confidence || 0.5,
        recommendations,
        nextSteps,
        timestamp: new Date().toISOString()
      };

      logger.info('Health form processing completed successfully', { 
        riskScore: result.riskScore,
        riskFactorsCount: result.riskFactors.length,
        recommendationsCount: result.recommendations.length
      });

      return result;
    } catch (error) {
      logger.error('Error processing health form', { 
        error: error.message,
        stack: error.stack
      });
      throw error;
    }
  }

  async processHealthReport(healthReportImage, healthData) {
    try {
      const imagePath = healthReportImage.path || path.join('uploads', healthReportImage.filename);
      logger.info('Processing health report', { 
        imagePath, 
        mimetype: healthReportImage.mimetype,
        isOCRInitialized: this.isOCRInitialized
      });

      let extractedText = '';

      // Check if file exists
      try {
        await fs.access(imagePath);
        logger.info('Health report file exists', { imagePath });
      } catch (error) {
        logger.error('Health report file not found', { imagePath, error: error.message });
        healthData.extractedReport = 'File not found - manual review required';
        return;
      }

      // Check if OCR is available
      if (!this.isOCRInitialized || !this.ocrService) {
        logger.warn('OCR service not available, skipping text extraction');
        healthData.extractedReport = 'OCR service unavailable - manual review required';
        return;
      }

      // Handle PDF files
      if (healthReportImage.mimetype === 'application/pdf') {
        try {
          const outputDir = path.join('uploads', 'converted', path.basename(imagePath, '.pdf'));
          logger.info('Converting PDF to images', { imagePath, outputDir });
          
          const imageFiles = await this.convertPdfToImage(imagePath, outputDir);
          logger.info(`PDF converted to ${imageFiles.length} images`);
          
          // Process each page
          for (let i = 0; i < imageFiles.length; i++) {
            const imgFile = imageFiles[i];
            logger.info(`Processing page ${i + 1}`, { imgFile });
            
            try {
              const pageText = await this.extractTextFromImage(imgFile);
              if (pageText && pageText.trim()) {
                extractedText += `\n\n--- Page ${i + 1} ---\n${pageText}`;
                logger.info(`Extracted text from page ${i + 1}`, { 
                  textLength: pageText.length,
                  preview: pageText.substring(0, 100)
                });
              }
            } catch (pageError) {
              logger.error(`Error processing page ${i + 1}`, { error: pageError.message });
              extractedText += `\n\n--- Page ${i + 1} ---\nError processing page: ${pageError.message}`;
            }
          }

          // Clean up converted images
          try {
            await fs.rmdir(outputDir, { recursive: true });
            logger.info('Cleaned up temporary image files');
          } catch (cleanupError) {
            logger.warn('Failed to clean up temporary files', { error: cleanupError.message });
          }
          
        } catch (pdfError) {
          logger.error('Error processing PDF file', { error: pdfError.message });
          extractedText = `PDF processing failed: ${pdfError.message}`;
        }
      } else {
        // Handle regular images
        try {
          logger.info('Processing image file', { imagePath });
          extractedText = await this.extractTextFromImage(imagePath);
          logger.info('Text extracted from image', { 
            textLength: extractedText ? extractedText.length : 0,
            preview: extractedText ? extractedText.substring(0, 100) : 'No text'
          });
        } catch (imageError) {
          logger.error('Error processing image file', { error: imageError.message });
          extractedText = `Image processing failed: ${imageError.message}`;
        }
      }

      if (extractedText && extractedText.trim()) {
        healthData.extractedReport = extractedText;
        
        // Try to parse health data with AI if available
        if (this.aiService && this.aiService.isReady() && typeof this.aiService.parseHealthData === 'function') {
          try {
            logger.info('Parsing extracted text with AI');
            const parsedData = await this.aiService.parseHealthData(extractedText);
            
            if (parsedData && Object.keys(parsedData).length > 0) {
              logger.info('AI parsed data successfully', { parsedData });
              // Merge parsed data, but don't overwrite existing form data
              Object.keys(parsedData).forEach(key => {
                if (parsedData[key] !== undefined && parsedData[key] !== null) {
                  // Map AI field names to our field names if needed
                  const mappedKey = this.mapAIFieldName(key);
                  if (!healthData[mappedKey] || healthData[mappedKey] === '') {
                    healthData[mappedKey] = parsedData[key];
                  }
                }
              });
            }
          } catch (aiError) {
            logger.warn('AI parsing failed, using manual data only', { error: aiError.message });
          }
        }
      } else {
        healthData.extractedReport = 'No text could be extracted from the document';
        logger.warn('No text extracted from health report');
      }

    } catch (error) {
      logger.error('Error processing health report', { 
        error: error.message,
        stack: error.stack
      });
      healthData.extractedReport = `Report processing failed: ${error.message}`;
    }
  }

  async extractTextFromImage(imagePath) {
    try {
      if (!this.ocrService) {
        throw new Error('OCR service not available');
      }

      // Try different OCR service method names
      if (typeof this.ocrService.extractTextFromImage === 'function') {
        return await this.ocrService.extractTextFromImage(imagePath);
      } else if (typeof this.ocrService.extractText === 'function') {
        return await this.ocrService.extractText(imagePath);
      } else if (typeof this.ocrService.recognize === 'function') {
        return await this.ocrService.recognize(imagePath);
      } else {
        throw new Error('No suitable OCR method found');
      }
    } catch (error) {
      logger.error('OCR extraction failed', { imagePath, error: error.message });
      throw error;
    }
  }

  mapAIFieldName(aiFieldName) {
    const fieldMap = {
      'height_cm': 'height',
      'weight_kg': 'weight',
      'blood_pressure': 'bloodPressure',
      'cholesterol_level': 'cholesterol',
      'exercise': 'exerciseFrequency',
      'family_history': 'familyHistory',
      'chronic_conditions': 'existingConditions',
      'occupation_type': 'occupation',
      'sleep_hours': 'sleepHours',
      'stress_level': 'stressLevel',
      'alcohol_consumption': 'alcoholConsumption'
    };
    
    return fieldMap[aiFieldName] || aiFieldName;
  }

  getBasicRiskFactors(healthData) {
    const riskFactors = [];
    
    if (healthData.age >= 60) {
      riskFactors.push('Advanced age (60+)');
    } else if (healthData.age >= 40) {
      riskFactors.push('Middle age (40+)');
    }

    const bmi = this.calculateBMI(healthData.height, healthData.weight);
    if (bmi >= 30) {
      riskFactors.push('Obesity (BMI ≥ 30)');
    } else if (bmi >= 25) {
      riskFactors.push('Overweight (BMI 25-29.9)');
    } else if (bmi < 18.5) {
      riskFactors.push('Underweight (BMI < 18.5)');
    }

    if (healthData.bloodPressure) {
      const bpMatch = healthData.bloodPressure.match(/(\d+)\/(\d+)/);
      if (bpMatch) {
        const systolic = parseInt(bpMatch[1]);
        const diastolic = parseInt(bpMatch[2]);
        if (systolic >= 140 || diastolic >= 90) {
          riskFactors.push('High blood pressure (Stage 2 Hypertension)');
        } else if (systolic >= 120 || diastolic >= 80) {
          riskFactors.push('Elevated blood pressure (Stage 1 Hypertension)');
        }
      }
    }

    if (healthData.smoker) {
      riskFactors.push('Smoking');
    }

    if (healthData.exerciseFrequency === 'never' || healthData.exerciseFrequency === 'rarely') {
      riskFactors.push('Sedentary lifestyle');
    }

    if (healthData.diet === 'unhealthy' || healthData.diet === 'poor') {
      riskFactors.push('Poor diet');
    }

    if (healthData.existingConditions && healthData.existingConditions.length > 0) {
      riskFactors.push(`Existing medical conditions (${healthData.existingConditions.length})`);
    }

    // Check for family history
    if (healthData.familyHistory && Array.isArray(healthData.familyHistory) && healthData.familyHistory.length > 0) {
      riskFactors.push(`Family history of chronic conditions (${healthData.familyHistory.length})`);
    }

    return riskFactors;
  }

  getBasicRecommendations(riskScore, riskFactors) {
    const recommendations = [];
    const nextSteps = [];

    if (riskScore >= 70) {
      recommendations.push('Immediate medical consultation recommended due to high risk factors');
      recommendations.push('Comprehensive health screening and blood work');
      nextSteps.push('Schedule appointment with primary care physician within 1 week');
      nextSteps.push('Consider specialist consultations as recommended by doctor');
    } else if (riskScore >= 50) {
      recommendations.push('Regular medical check-ups and monitoring recommended');
      recommendations.push('Focus on lifestyle modifications to reduce risk factors');
      nextSteps.push('Schedule routine check-up within 1 month');
      nextSteps.push('Implement gradual lifestyle changes');
    } else {
      recommendations.push('Maintain healthy lifestyle habits');
      recommendations.push('Regular preventive care and screenings');
      nextSteps.push('Annual health check-up');
      nextSteps.push('Continue current healthy practices');
    }

    // Add specific recommendations based on risk factors
    riskFactors.forEach(riskFactor => {
      if (riskFactor.includes('BMI') || riskFactor.includes('weight')) {
        recommendations.push('Weight management through balanced diet and regular exercise');
      }
      
      if (riskFactor.includes('blood pressure')) {
        recommendations.push('Monitor blood pressure regularly and consider dietary changes (reduce sodium)');
      }
      
      if (riskFactor.includes('Smoking')) {
        recommendations.push('Smoking cessation program strongly recommended');
        nextSteps.push('Consult healthcare provider about smoking cessation aids');
      }
      
      if (riskFactor.includes('Sedentary')) {
        recommendations.push('Increase physical activity gradually - aim for 150 minutes moderate exercise weekly');
      }
    });

    // Default recommendations
    if (recommendations.length < 3) {
      recommendations.push('Maintain a balanced diet rich in fruits, vegetables, and whole grains');
      recommendations.push('Stay hydrated and get adequate sleep (7-9 hours nightly)');
      recommendations.push('Manage stress through relaxation techniques or meditation');
    }

    if (nextSteps.length === 0) {
      nextSteps.push('Schedule a routine check-up');
      nextSteps.push('Track your health metrics regularly');
    }

    return { recommendations, nextSteps };
  }

  calculateBMI(height, weight) {
    if (!height || !weight || height <= 0 || weight <= 0) {
      return 0;
    }
    // Height in meters, weight in kg
    const heightInMeters = height / 100;
    return weight / (heightInMeters * heightInMeters);
  }

  calculateBasicRiskScore(healthData, riskFactors = []) {
    let score = 0;
    
    // Age factor
    if (healthData.age >= 60) score += 30;
    else if (healthData.age >= 40) score += 20;
    else if (healthData.age >= 20) score += 10;

    // BMI factor
    const bmi = this.calculateBMI(healthData.height, healthData.weight);
    if (bmi >= 30) score += 25;
    else if (bmi >= 25) score += 15;
    else if (bmi < 18.5) score += 10;

    // Blood pressure
    if (healthData.bloodPressure) {
      const bpMatch = healthData.bloodPressure.match(/(\d+)\/(\d+)/);
      if (bpMatch) {
        const systolic = parseInt(bpMatch[1]);
        const diastolic = parseInt(bpMatch[2]);
        if (systolic >= 140 || diastolic >= 90) score += 20;
        else if (systolic >= 120 || diastolic >= 80) score += 10;
      }
    }

    // Lifestyle factors
    if (healthData.smoker) score += 20;
    if (healthData.exerciseFrequency === 'never') score += 15;
    if (healthData.diet === 'unhealthy') score += 10;

    // Existing conditions
    if (healthData.existingConditions && healthData.existingConditions.length > 0) {
      score += healthData.existingConditions.length * 10;
    }

    // Family history
    if (healthData.familyHistory && Array.isArray(healthData.familyHistory)) {
      score += healthData.familyHistory.length * 5;
    }

    // Additional risk factors from AI or basic analysis
    if (riskFactors && riskFactors.length > 0) {
      score += riskFactors.length * 3;
    }

    // Cap the score at 100
    return Math.min(100, Math.max(0, score));
  }

  async generateRecommendations(riskScore, riskFactors = []) {
    try {
      if (this.aiService && this.aiService.isReady() && typeof this.aiService.generateRecommendations === 'function') {
        return await this.aiService.generateRecommendations(riskScore, riskFactors);
      } else {
        return this.getBasicRecommendations(riskScore, riskFactors);
      }
    } catch (error) {
      logger.error('Error generating recommendations', { error: error.message });
      return this.getBasicRecommendations(riskScore, riskFactors);
    }
  }

  async validateHealthData(healthData) {
    try {
      if (this.aiService && this.aiService.isReady() && typeof this.aiService.validateHealthData === 'function') {
        return await this.aiService.validateHealthData(healthData);
      } else {
        return this.performBasicValidation(healthData);
      }
    } catch (error) {
      logger.error('Error validating health data', { error: error.message });
      return this.performBasicValidation(healthData);
    }
  }

  performBasicValidation(healthData) {
    const issues = [];
    
    if (!healthData.age || healthData.age < 1 || healthData.age > 150) {
      issues.push('Age must be between 1 and 150');
    }
    
    if (!healthData.height || healthData.height < 50 || healthData.height > 300) {
      issues.push('Height must be between 50cm and 300cm');
    }
    
    if (!healthData.weight || healthData.weight < 1 || healthData.weight > 500) {
      issues.push('Weight must be between 1kg and 500kg');
    }
    
    if (!['male', 'female', 'other'].includes(healthData.gender)) {
      issues.push('Gender must be male, female, or other');
    }

    return { isValid: issues.length === 0, issues, confidence: 1.0 };
  }

  async saveHealthProfile(userId, profileData) {
    try {
      const profileDir = path.join('data', 'profiles');
      logger.debug('Attempting to save profile', { userId, profileDir });
      
      // Ensure directory exists
      try {
        await fs.access(profileDir);
        logger.debug('Profile directory exists', { profileDir });
      } catch (dirError) {
        if (dirError.code === 'ENOENT') {
          logger.debug('Creating profile directory', { profileDir });
          await fs.mkdir(profileDir, { recursive: true });
          logger.info(`Created profiles directory at ${profileDir}`);
        } else {
          logger.error('Error accessing profile directory', { error: dirError });
          throw dirError;
        }
      }
      
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const fileName = `health_profile_${userId}_${timestamp}.json`;
      const filePath = path.join(profileDir, fileName);
      
      logger.debug('Attempting to write profile file', { filePath });
      const dataToSave = JSON.stringify(profileData, null, 2);
      logger.debug('Data to save:', { dataLength: dataToSave.length });
      
      await fs.writeFile(filePath, dataToSave);
      logger.info(`Saved health profile for user ${userId} at ${filePath}`);
      
      // Verify file was written
      try {
        const stats = await fs.stat(filePath);
        logger.debug('File stats after write:', { size: stats.size });
      } catch (statError) {
        logger.error('Failed to verify file after write', { error: statError });
      }
      
      return { success: true, filePath };
    } catch (error) {
      logger.error('Error saving health profile', { 
        userId,
        error: error.message,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
        profileDataKeys: Object.keys(profileData || {})
      });
      throw new Error('Failed to save health profile: ' + error.message);
    }
  }

  // Add these methods to your HealthProfileService class to match specifications

/**
 * Step 1: OCR/Text Parsing - Parse and validate input data
 */
async parseHealthInput(input, isImage = false) {
    try {
      let rawData = {};
      let extractedText = '';
      
      if (isImage) {
        // Handle image/PDF OCR
        extractedText = await this.extractTextFromImage(input.path);
        if (this.aiService && this.aiService.isReady()) {
          rawData = await this.aiService.parseHealthData(extractedText);
        } else {
          // Basic text parsing fallback
          rawData = this.parseTextManually(extractedText);
        }
      } else {
        // Handle direct JSON/text input
        rawData = typeof input === 'string' ? JSON.parse(input) : input;
      }
  
      // Define expected fields per specification
      const expectedFields = ['age', 'smoker', 'exercise', 'diet', 'gender', 'height', 'weight'];
      const missingFields = expectedFields.filter(field => 
        !rawData[field] || rawData[field] === '' || rawData[field] === null
      );
      
      // Calculate confidence based on completeness and OCR quality
      const completeness = (expectedFields.length - missingFields.length) / expectedFields.length;
      const confidence = isImage ? Math.min(0.95, completeness * 0.9) : completeness;
      
      // Guardrail check - >50% fields missing
      if (missingFields.length > expectedFields.length * 0.5) {
        return {
          status: "incomplete_profile",
          reason: ">50% fields missing",
          missing_fields: missingFields,
          confidence: confidence
        };
      }
  
      return {
        answers: this.normalizeAnswers(rawData),
        missing_fields: missingFields,
        confidence: Math.round(confidence * 100) / 100,
        ...(isImage && { extracted_text: extractedText })
      };
  
    } catch (error) {
      logger.error('Error parsing health input', { error: error.message });
      throw error;
    }
  }
  
  /**
   * Step 2: Factor Extraction - Convert answers to risk factors
   */
  async extractHealthRiskFactors(answers) {
    try {
      let factors = [];
      let confidence = 0.8;
  
      if (this.aiService && this.aiService.isReady()) {
        const aiResult = await this.aiService.extractRiskFactors(answers);
        factors = aiResult.factors || [];
        confidence = aiResult.confidence || 0.8;
      } else {
        // Fallback to basic factor extraction
        factors = this.extractBasicFactors(answers);
        confidence = 0.7; // Lower confidence for basic extraction
      }
  
      return {
        factors,
        confidence: Math.round(confidence * 100) / 100
      };
  
    } catch (error) {
      logger.error('Error extracting risk factors', { error: error.message });
      // Return basic factors on error
      return {
        factors: this.extractBasicFactors(answers),
        confidence: 0.5
      };
    }
  }
  
  /**
   * Step 3: Risk Classification - Compute risk level and score
   */
  async classifyHealthRisk(answers, factors) {
    try {
      // Calculate base score
      const score = this.calculateRiskScore(answers, factors);
      
      // Determine risk level
      let riskLevel = 'low';
      if (score >= 70) riskLevel = 'high';
      else if (score >= 40) riskLevel = 'medium';
      
      // Generate rationale based on primary risk factors
      const rationale = this.generateRiskRationale(factors, answers);
  
      return {
        risk_level: riskLevel,
        score: Math.round(score),
        rationale
      };
  
    } catch (error) {
      logger.error('Error classifying health risk', { error: error.message });
      return {
        risk_level: 'medium',
        score: 50,
        rationale: ['Unable to fully assess risk factors']
      };
    }
  }
  
  /**
   * Step 4: Recommendations - Generate actionable guidance
   */
  async generateHealthRecommendations(riskLevel, factors, score) {
    try {
      let recommendations = [];
  
      if (this.aiService && this.aiService.isReady()) {
        const aiResult = await this.aiService.generateRecommendations(score, factors);
        recommendations = aiResult.recommendations || [];
      } else {
        recommendations = this.generateBasicRecommendations(factors, riskLevel);
      }
  
      return {
        risk_level: riskLevel,
        factors,
        recommendations,
        status: "ok"
      };
  
    } catch (error) {
      logger.error('Error generating recommendations', { error: error.message });
      return {
        risk_level: riskLevel,
        factors,
        recommendations: ['Consult with healthcare provider for personalized advice'],
        status: "ok"
      };
    }
  }
  
  /**
   * Helper: Normalize answers to standard format
   */
  normalizeAnswers(rawData) {
    const normalized = {};
    
    // Normalize age
    if (rawData.age) {
      normalized.age = parseInt(rawData.age) || null;
    }
    
    // Normalize smoker
    if (rawData.smoker !== undefined) {
      const smokerValue = String(rawData.smoker).toLowerCase();
      normalized.smoker = smokerValue === 'true' || smokerValue === 'yes' || smokerValue === '1';
    }
    
    // Normalize exercise
    if (rawData.exercise) {
      normalized.exercise = String(rawData.exercise).toLowerCase();
    }
    
    // Normalize diet
    if (rawData.diet) {
      normalized.diet = String(rawData.diet).toLowerCase();
    }
    
    // Copy other fields as-is
    ['gender', 'height', 'weight', 'bloodPressure', 'cholesterol'].forEach(field => {
      if (rawData[field] !== undefined) {
        normalized[field] = rawData[field];
      }
    });
    
    return normalized;
  }
  
  /**
   * Helper: Extract basic risk factors without AI
   */
  extractBasicFactors(answers) {
    const factors = [];
    
    if (answers.smoker === true) {
      factors.push('smoking');
    }
    
    if (answers.exercise === 'rarely' || answers.exercise === 'never') {
      factors.push('low exercise');
    }
    
    if (answers.diet && (answers.diet.includes('sugar') || answers.diet === 'unhealthy')) {
      factors.push('poor diet');
    }
    
    if (answers.age >= 60) {
      factors.push('advanced age');
    }
    
    // BMI-related factors
    if (answers.height && answers.weight) {
      const bmi = this.calculateBMI(answers.height, answers.weight);
      if (bmi >= 30) factors.push('obesity');
      else if (bmi >= 25) factors.push('overweight');
    }
    
    return factors;
  }
  
  /**
   * Helper: Calculate risk score
   */
  calculateRiskScore(answers, factors) {
    let score = 0;
    
    // Age scoring
    if (answers.age >= 65) score += 25;
    else if (answers.age >= 45) score += 15;
    else if (answers.age >= 30) score += 5;
    
    // Factor-based scoring
    factors.forEach(factor => {
      switch (factor.toLowerCase()) {
        case 'smoking': score += 30; break;
        case 'poor diet': score += 20; break;
        case 'low exercise': score += 15; break;
        case 'obesity': score += 25; break;
        case 'overweight': score += 10; break;
        case 'advanced age': score += 20; break;
        default: score += 5;
      }
    });
    
    return Math.min(100, score);
  }
  
  /**
   * Helper: Generate risk rationale
   */
  generateRiskRationale(factors, answers) {
    const rationale = [];
    
    factors.forEach(factor => {
      switch (factor.toLowerCase()) {
        case 'smoking':
          rationale.push('smoking');
          break;
        case 'poor diet':
          if (answers.diet && answers.diet.includes('sugar')) {
            rationale.push('high sugar diet');
          } else {
            rationale.push('poor diet');
          }
          break;
        case 'low exercise':
          rationale.push('low activity');
          break;
        default:
          rationale.push(factor);
      }
    });
    
    return rationale;
  }
  
  /**
   * Helper: Generate basic recommendations
   */
  generateBasicRecommendations(factors, riskLevel) {
    const recommendations = [];
    
    factors.forEach(factor => {
      switch (factor.toLowerCase()) {
        case 'smoking':
          recommendations.push('Quit smoking');
          break;
        case 'poor diet':
          recommendations.push('Reduce sugar');
          break;
        case 'low exercise':
          recommendations.push('Walk 30 mins daily');
          break;
        case 'obesity':
        case 'overweight':
          recommendations.push('Maintain healthy weight');
          break;
      }
    });
    
    // Add general recommendations based on risk level
    if (riskLevel === 'high') {
      recommendations.push('Consult healthcare provider immediately');
    } else if (riskLevel === 'medium') {
      recommendations.push('Schedule regular check-ups');
    } else {
      recommendations.push('Continue healthy habits');
    }
    
    return recommendations;
  }
  
  /**
   * Main method that follows the 4-step specification exactly
   */
  async processHealthFormBySteps(input, isImage = false) {
    try {
      // Step 1: Parse input
      logger.info('Step 1: Parsing health input');
      const parseResult = await this.parseHealthInput(input, isImage);
      
      // Check for incomplete profile guardrail
      if (parseResult.status === 'incomplete_profile') {
        return parseResult;
      }
      
      // Step 2: Extract factors
      logger.info('Step 2: Extracting risk factors');
      const factorResult = await this.extractHealthRiskFactors(parseResult.answers);
      
      // Step 3: Classify risk
      logger.info('Step 3: Classifying health risk');
      const riskResult = await this.classifyHealthRisk(parseResult.answers, factorResult.factors);
      
      // Step 4: Generate recommendations
      logger.info('Step 4: Generating recommendations');
      const recommendations = await this.generateHealthRecommendations(
        riskResult.risk_level, 
        factorResult.factors, 
        riskResult.score
      );
      
      return {
        step1: parseResult,
        step2: factorResult,
        step3: riskResult,
        step4: recommendations,
        final_output: recommendations
      };
  
    } catch (error) {
      logger.error('Error in step-by-step processing', { error: error.message });
      throw error;
    }
  }
}
