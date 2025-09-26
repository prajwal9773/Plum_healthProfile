

import Tesseract from 'tesseract.js';
import logger from '../utils/logger.js';
import path from 'path';
import fs from 'fs/promises';

class OCRService {
  constructor() {
    this.isInitialized = false;
    this.worker = null;
  }

  async initialize() {
    try {
      // Create a new Tesseract worker
      this.worker = await Tesseract.createWorker('eng', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            logger.debug(`OCR Progress: ${Math.round(m.progress * 100)}%`);
          }
        }
      });

      // Configure the worker for better medical text recognition
      await this.worker.setParameters({
        tessedit_char_whitelist: '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz .,:;()-/+=%',
        tessedit_pageseg_mode: Tesseract.PSM.SINGLE_BLOCK,
        preserve_interword_spaces: '1'
      });

      this.isInitialized = true;
      logger.info('OCR Service initialized successfully with Tesseract');
    } catch (error) {
      logger.error('Failed to initialize OCR Service', { error: error.message });
      this.isInitialized = false;
      throw error;
    }
  }

  async extractTextFromImage(imagePath) {
    if (!this.isInitialized || !this.worker) {
      throw new Error('OCR Service not initialized');
    }

    try {
      // Check if file exists
      await fs.access(imagePath);
      
      logger.info('Starting OCR text extraction', { imagePath });
      
      // Perform OCR
      const { data: { text } } = await this.worker.recognize(imagePath);
      
      // Clean up the extracted text
      const cleanText = this.cleanExtractedText(text);
      
      logger.info('OCR text extraction completed', { 
        imagePath,
        originalLength: text.length,
        cleanedLength: cleanText.length,
        preview: cleanText.substring(0, 200)
      });

      return cleanText;
    } catch (error) {
      logger.error('OCR text extraction failed', { 
        imagePath,
        error: error.message 
      });
      throw error;
    }
  }

  async extractText(imagePath) {
    // Alias for extractTextFromImage for compatibility
    return this.extractTextFromImage(imagePath);
  }

  async recognize(imagePath) {
    // Another alias for extractTextFromImage for compatibility
    return this.extractTextFromImage(imagePath);
  }

  cleanExtractedText(text) {
    if (!text) return '';
    
    return text
      // Remove excessive whitespace
      .replace(/\s+/g, ' ')
      // Remove common OCR artifacts
      .replace(/[|\\]/g, 'I')
      .replace(/0(?=\D)/g, 'O')
      .replace(/(?<=\D)0/g, 'O')
      // Fix common medical terms
      .replace(/\bBlood\s*Pressure\b/gi, 'Blood Pressure')
      .replace(/\bCholesterol\b/gi, 'Cholesterol')
      .replace(/\bDiabetes\b/gi, 'Diabetes')
      .replace(/\bHypertension\b/gi, 'Hypertension')
      .replace(/\bBMI\b/gi, 'BMI')
      // Fix common measurement units
      .replace(/\bkg\b/gi, 'kg')
      .replace(/\bcm\b/gi, 'cm')
      .replace(/\bmm\s*Hg\b/gi, 'mmHg')
      .replace(/\bmg\/dL\b/gi, 'mg/dL')
      // Clean up line breaks and trim
      .replace(/\n\s*\n/g, '\n')
      .trim();
  }

  async processHealthDocument(imagePath) {
    try {
      const text = await this.extractTextFromImage(imagePath);
      
      // Extract common health metrics using regex patterns
      const healthMetrics = this.extractHealthMetrics(text);
      
      return {
        rawText: text,
        extractedMetrics: healthMetrics
      };
    } catch (error) {
      logger.error('Error processing health document', { error: error.message });
      throw error;
    }
  }

  extractHealthMetrics(text) {
    const metrics = {};
    
    try {
      // Age extraction
      const ageMatch = text.match(/age\s*:?\s*(\d{1,3})/i);
      if (ageMatch) {
        metrics.age = parseInt(ageMatch[1]);
      }

      // Gender
      const genderMatch = text.match(/gender\s*:?\s*(male|female|m|f)\b/i);
      if (genderMatch) {
        const gender = genderMatch[1].toLowerCase();
        metrics.gender = gender === 'm' ? 'male' : gender === 'f' ? 'female' : gender;
      }

      // Height extraction (cm)
      const heightMatch = text.match(/height\s*:?\s*(\d{2,3})\s*cm/i) || 
                         text.match(/(\d{2,3})\s*cm.*height/i);
      if (heightMatch) {
        metrics.height_cm = parseInt(heightMatch[1]);
      }

      // Weight extraction (kg)
      const weightMatch = text.match(/weight\s*:?\s*(\d{2,3}(?:\.\d)?)\s*kg/i) ||
                         text.match(/(\d{2,3}(?:\.\d)?)\s*kg.*weight/i);
      if (weightMatch) {
        metrics.weight_kg = parseFloat(weightMatch[1]);
      }

      // BMI extraction
      const bmiMatch = text.match(/bmi\s*:?\s*(\d{1,2}(?:\.\d)?)/i);
      if (bmiMatch) {
        metrics.bmi = parseFloat(bmiMatch[1]);
      }

      // Blood pressure extraction
      const bpMatch = text.match(/blood\s*pressure\s*:?\s*(\d{2,3})\/(\d{2,3})/i) ||
                     text.match(/(\d{2,3})\/(\d{2,3}).*(?:blood\s*pressure|bp)/i);
      if (bpMatch) {
        metrics.blood_pressure = `${bpMatch[1]}/${bpMatch[2]}`;
      }

      // Cholesterol extraction
      const cholMatch = text.match(/cholesterol\s*:?\s*(normal|high|low|borderline|\d+)/i);
      if (cholMatch) {
        metrics.cholesterol_level = cholMatch[1].toLowerCase();
      }

      // Blood sugar extraction
      const sugarMatch = text.match(/blood\s*sugar\s*:?\s*(normal|high|low|\d+)/i) ||
                        text.match(/glucose\s*:?\s*(normal|high|low|\d+)/i);
      if (sugarMatch) {
        metrics.blood_sugar_level = sugarMatch[1].toLowerCase();
      }

      // Smoking status
      const smokerMatch = text.match(/smoker\s*:?\s*(yes|no|true|false)/i);
      if (smokerMatch) {
        const status = smokerMatch[1].toLowerCase();
        metrics.smoker = status === 'yes' || status === 'true';
      }

      // Exercise frequency
      const exerciseMatch = text.match(/exercise\s*:?\s*([^,\n]{5,30})/i);
      if (exerciseMatch) {
        metrics.exercise = exerciseMatch[1].trim();
      }

      // Diet information
      const dietMatch = text.match(/diet\s*:?\s*([^,\n]{5,20})/i);
      if (dietMatch) {
        metrics.diet = dietMatch[1].trim();
      }

      // Sleep hours
      const sleepMatch = text.match(/sleep\s*(?:hours?)?\s*:?\s*(\d{1,2})/i);
      if (sleepMatch) {
        metrics.sleep_hours = parseInt(sleepMatch[1]);
      }

      // Stress level
      const stressMatch = text.match(/stress\s*(?:level)?\s*:?\s*(low|medium|moderate|high)/i);
      if (stressMatch) {
        metrics.stress_level = stressMatch[1].toLowerCase();
      }

      // Occupation type
      const occupationMatch = text.match(/occupation\s*(?:type)?\s*:?\s*([^,\n]{5,30})/i);
      if (occupationMatch) {
        metrics.occupation_type = occupationMatch[1].trim();
      }

      // Family history
      const familyHistoryMatch = text.match(/family\s*history\s*:?\s*([^,\n]{5,50})/i);
      if (familyHistoryMatch) {
        const history = familyHistoryMatch[1].trim();
        metrics.family_history = [history];
      }

      // Chronic conditions
      const conditionsMatch = text.match(/chronic\s*conditions?\s*:?\s*([^,\n]{5,50})/i);
      if (conditionsMatch) {
        const conditions = conditionsMatch[1].trim();
        metrics.chronic_conditions = [conditions];
      }

      // Medications
      const medicationsMatch = text.match(/medications?\s*:?\s*([^,\n]{5,50})/i);
      if (medicationsMatch) {
        const medications = medicationsMatch[1].trim();
        metrics.medications = [medications];
      }

      // Allergies
      const allergiesMatch = text.match(/allergies\s*:?\s*([^,\n]{5,50})/i);
      if (allergiesMatch) {
        const allergies = allergiesMatch[1].trim();
        metrics.allergies = [allergies];
      }

      // Mental health status
      const mentalHealthMatch = text.match(/mental\s*health\s*(?:status)?\s*:?\s*(good|poor|fair|excellent)/i);
      if (mentalHealthMatch) {
        metrics.mental_health_status = mentalHealthMatch[1].toLowerCase();
      }

      // Depression/anxiety screening
      const depressionMatch = text.match(/depression\s*anxiety\s*screening\s*:?\s*(yes|no|positive|negative)/i);
      if (depressionMatch) {
        const result = depressionMatch[1].toLowerCase();
        metrics.depression_anxiety_screening = result === 'yes' || result === 'positive';
      }

      // Alcohol consumption
      const alcoholMatch = text.match(/alcohol\s*consumption\s*:?\s*([^,\n]{5,30})/i);
      if (alcoholMatch) {
        metrics.alcohol_consumption = alcoholMatch[1].trim();
      }

      logger.info('Health metrics extracted from text', { 
        metricsCount: Object.keys(metrics).length,
        metrics: Object.keys(metrics)
      });

    } catch (error) {
      logger.error('Error extracting health metrics', { error: error.message });
    }

    return metrics;
  }

  async terminate() {
    if (this.worker) {
      try {
        await this.worker.terminate();
        this.worker = null;
        this.isInitialized = false;
        logger.info('OCR Service terminated successfully');
      } catch (error) {
        logger.error('Error terminating OCR worker', { error: error.message });
      }
    }
  }

  // Method to check if service is ready
  isReady() {
    return this.isInitialized && this.worker !== null;
  }

  // Method to handle multiple images (for PDF pages)
  async extractTextFromMultipleImages(imagePaths) {
    if (!this.isReady()) {
      throw new Error('OCR Service not initialized');
    }

    const results = [];
    
    for (let i = 0; i < imagePaths.length; i++) {
      try {
        const text = await this.extractTextFromImage(imagePaths[i]);
        results.push({
          page: i + 1,
          imagePath: imagePaths[i],
          text: text
        });
      } catch (error) {
        logger.error(`Error processing image ${i + 1}`, { 
          imagePath: imagePaths[i],
          error: error.message 
        });
        results.push({
          page: i + 1,
          imagePath: imagePaths[i],
          text: `Error processing page: ${error.message}`,
          error: true
        });
      }
    }

    return results;
  }

  // Method to validate if an image is processable
  async validateImage(imagePath) {
    try {
      await fs.access(imagePath);
      
      // Check file extension
      const ext = path.extname(imagePath).toLowerCase();
      const validExtensions = ['.png', '.jpg', '.jpeg', '.bmp', '.tiff', '.gif'];
      
      if (!validExtensions.includes(ext)) {
        return { valid: false, error: 'Invalid image format' };
      }

      // Check file size (max 10MB)
      const stats = await fs.stat(imagePath);
      if (stats.size > 10 * 1024 * 1024) {
        return { valid: false, error: 'File too large (max 10MB)' };
      }

      return { valid: true };
    } catch (error) {
      return { valid: false, error: error.message };
    }
  }
}

// Export a singleton instance
export default new OCRService();