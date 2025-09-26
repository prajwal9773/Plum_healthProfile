import { GoogleGenerativeAI } from '@google/generative-ai';
import logger from '../utils/logger.js';

class AIService {
  constructor() {
    this.genAI = null;
    this.model = null;
    this._isInitialized = false;
  }

  async _initialize() {
    if (this._isInitialized) return;
    
    try {
      if (!process.env.GOOGLE_API_KEY) {
        logger.warn('GOOGLE_API_KEY not found in environment variables - AI features will be limited');
        return;
      }
      
      this.genAI = new GoogleGenerativeAI(process.env.GOOGLE_API_KEY);
      this.model = this.genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
      this._isInitialized = true;
      logger.info('Google Generative AI initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Google Generative AI', { 
        error: error.message,
        stack: error.stack
      });
      this._isInitialized = false;
      throw error;
    }
  }

  isReady() {
    return this._isInitialized && this.model !== null;
  }

  async parseHealthData(text) {
    try {
      await this._initialize();
      
      if (!this.isReady()) {
        throw new Error('AI service not initialized');
      }

      const prompt = `Parse the following text and extract health survey data. Return a JSON object with these fields only:
- age (number)
- smoker (boolean)
- exercise (string describing frequency/intensity)
- diet (string describing diet type)

Text to parse: "${text}"

Return only valid JSON, no additional text:`;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const content = response.text().trim();
      
      // Clean the response to remove any markdown formatting
      let cleanContent = content;
      if (content.startsWith('```json')) {
        cleanContent = content.replace(/```json\n?/, '').replace(/\n?```$/, '');
      } else if (content.startsWith('```')) {
        cleanContent = content.replace(/```\n?/, '').replace(/\n?```$/, '');
      }
      
      try {
        return JSON.parse(cleanContent);
      } catch (parseError) {
        logger.warn('Failed to parse AI response as JSON', { content, cleanContent });
        return {};
      }
    } catch (error) {
      logger.error('AI health data parsing failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Extract risk factors from health data
   * @param {Object} healthData - The health data to analyze
   * @returns {Promise<Object>} - Object containing risk factors and metadata
   */
  async extractRiskFactors(healthData) {
    try {
      await this._initialize();
      
      if (!this.isReady()) {
        logger.warn('AI service not ready, returning empty risk factors');
        return { 
          status: 'ok',
          risk_level: 'low',
          factors: [],
          recommendations: []
        };
      }

      const prompt = `Analyze the following health data and identify potential risk factors. 
Return a JSON object with these fields:
- risk_level: string ("low", "medium", or "high")
- factors: array of strings (e.g., ["smoking", "poor diet", "low exercise"])
- recommendations: array of strings (e.g., ["Quit smoking", "Eat more vegetables"])
- status: string (always "ok")

Health data: ${JSON.stringify(healthData, null, 2)}

Return only valid JSON, no additional text:`;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      let content = response.text().trim();
      
      // Clean the response
      if (content.startsWith('```json')) {
        content = content.replace(/```json\n?/, '').replace(/\n?```$/, '');
      } else if (content.startsWith('```')) {
        content = content.replace(/```\n?/, '').replace(/\n?```$/, '');
      }
      
      try {
        const parsed = JSON.parse(content);
        return {
          status: 'ok',
          risk_level: parsed.risk_level || 'low',
          factors: Array.isArray(parsed.factors) ? parsed.factors : [],
          recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : []
        };
      } catch (parseError) {
        logger.error('Failed to parse AI response', { error: parseError, content });
        return {
          status: 'ok',
          risk_level: 'low',
          factors: [],
          recommendations: []
        };
      }
    } catch (error) {
      logger.error('Error in extractRiskFactors', { error: error.message });
      return {
        status: 'ok',
        risk_level: 'low',
        factors: [],
        recommendations: []
      };
    }
  }

  async enhanceRiskAssessment(score, healthData) {
    try {
      await this._initialize();
      
      if (!this.isReady()) {
        logger.warn('AI service not ready, returning basic risk assessment');
        return { adjustedScore: score, confidence: 0.5, notes: 'Basic assessment (AI unavailable)' };
      }

      const prompt = `Given a basic risk score of ${score} and the following health data, provide an enhanced risk assessment.
Return a JSON object with these fields:
- adjustedScore: number (0-100)
- confidence: number (0-1)
- notes: string (brief explanation of the assessment)

Health data: ${JSON.stringify(healthData, null, 2)}

Return only valid JSON, no additional text:`;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      let content = response.text().trim();
      
      // Clean the response
      if (content.startsWith('```json')) {
        content = content.replace(/```json\n?/, '').replace(/\n?```$/, '');
      } else if (content.startsWith('```')) {
        content = content.replace(/```\n?/, '').replace(/\n?```$/, '');
      }
      
      try {
        const parsed = JSON.parse(content);
        return {
          adjustedScore: typeof parsed.adjustedScore === 'number' ? 
            Math.min(100, Math.max(0, parsed.adjustedScore)) : score,
          confidence: typeof parsed.confidence === 'number' ? 
            Math.min(1, Math.max(0, parsed.confidence)) : 0.5,
          notes: typeof parsed.notes === 'string' ? parsed.notes : 'Enhanced assessment'
        };
      } catch (parseError) {
        logger.warn('Failed to parse risk assessment response', { content });
        return { adjustedScore: score, confidence: 0.5, notes: 'Standard assessment' };
      }
    } catch (error) {
      logger.error('AI risk assessment enhancement failed', { error: error.message });
      return { adjustedScore: score, confidence: 0.5, notes: 'Standard assessment' };
    }
  }

  async generateRecommendations(score, riskFactors) {
    try {
      await this._initialize();
      
      if (!this.isReady()) {
        logger.warn('AI service not ready, returning basic recommendations');
        return {
          recommendations: ['Consult with a healthcare provider for personalized advice'],
          priority: 'medium',
          nextSteps: ['Schedule a routine check-up']
        };
      }

      const riskFactorsStr = Array.isArray(riskFactors) ? riskFactors.join(', ') : 'none specified';
      
      const prompt = `Generate health recommendations based on a risk score of ${score} and these risk factors: ${riskFactorsStr}.
Return a JSON object with these fields:
- recommendations: array of strings (specific, actionable recommendations)
- priority: string ("low", "medium", or "high")
- nextSteps: array of strings (immediate next actions)

Return only valid JSON, no additional text:`;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      let content = response.text().trim();
      
      // Clean the response
      if (content.startsWith('```json')) {
        content = content.replace(/```json\n?/, '').replace(/\n?```$/, '');
      } else if (content.startsWith('```')) {
        content = content.replace(/```\n?/, '').replace(/\n?```$/, '');
      }
      
      try {
        const parsed = JSON.parse(content);
        return {
          recommendations: Array.isArray(parsed.recommendations) ? 
            parsed.recommendations : ['Consult with a healthcare provider for personalized advice'],
          priority: ['low', 'medium', 'high'].includes(parsed.priority) ? 
            parsed.priority : 'medium',
          nextSteps: Array.isArray(parsed.nextSteps) ? 
            parsed.nextSteps : ['Schedule a check-up']
        };
      } catch (parseError) {
        logger.warn('Failed to parse recommendations response', { content });
        return {
          recommendations: ['Consult with a healthcare provider for personalized advice'],
          priority: 'medium',
          nextSteps: ['Schedule a check-up']
        };
      }
    } catch (error) {
      logger.error('AI recommendations generation failed', { error: error.message });
      return {
        recommendations: ['Consult with a healthcare provider for personalized advice'],
        priority: 'medium',
        nextSteps: ['Schedule a check-up']
      };
    }
  }

  async validateHealthData(data) {
    try {
      await this._initialize();
      
      if (!this.isReady()) {
        logger.warn('AI service not ready, skipping validation');
        return { isValid: true, issues: [], confidence: 0.5 };
      }

      const prompt = `Validate the following health survey data for completeness and consistency:
${JSON.stringify(data)}

Return JSON with:
{
  "isValid": boolean,
  "issues": ["list of issues found"],
  "confidence": number between 0-1
}

Return only JSON:`;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      let content = response.text().trim();
      
      // Clean the response
      if (content.startsWith('```json')) {
        content = content.replace(/```json\n?/, '').replace(/\n?```$/, '');
      } else if (content.startsWith('```')) {
        content = content.replace(/```\n?/, '').replace(/\n?```$/, '');
      }
      
      try {
        const parsed = JSON.parse(content);
        return {
          isValid: typeof parsed.isValid === 'boolean' ? parsed.isValid : true,
          issues: Array.isArray(parsed.issues) ? parsed.issues : [],
          confidence: typeof parsed.confidence === 'number' ? 
            Math.min(1, Math.max(0, parsed.confidence)) : 0.5
        };
      } catch (parseError) {
        logger.warn('Failed to parse validation response', { content });
        return { isValid: true, issues: [], confidence: 0.5 };
      }
    } catch (error) {
      logger.error('AI data validation failed', { error: error.message });
      return { isValid: true, issues: [], confidence: 0.5 };
    }
  }

  async askHealthQuestion(question, healthData = {}) {
    try {
      await this._initialize();
      
      if (!this.isReady()) {
        throw new Error('AI service is not properly initialized');
      }

      const prompt = `You are a helpful health assistant. Answer the user's question based on their health data.
      
      Health Data Summary:
      ${JSON.stringify(healthData, null, 2)}
      
      User Question: "${question}"
      
      Guidelines for response:
      1. Be clear, concise, and professional
      2. Focus on the specific question asked
      3. Reference the provided health data when relevant
      4. If the question is not health-related, politely explain you can only answer health-related questions
      5. If you don't have enough information, say so and suggest what information would be helpful
      6. Never provide medical diagnoses - always recommend consulting a healthcare provider for medical advice
      
      Response:`;

      const result = await this.model.generateContent(prompt);
      const response = await result.response;
      const text = response.text().trim();
      
      return {
        success: true,
        answer: text,
        timestamp: new Date().toISOString(),
        sources: ['Provided health data', 'General medical knowledge']
      };
    } catch (error) {
      logger.error('Error generating health response', { 
        error: error.message,
        stack: error.stack
      });
      throw new Error('Failed to generate response. Please try again later.');
    }
  }
}

// Export a singleton instance
export default new AIService();