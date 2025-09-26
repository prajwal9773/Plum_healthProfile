import swaggerJsdoc from 'swagger-jsdoc';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Health Profile API',
      version: '1.0.0',
      description: 'API for processing health documents and generating risk assessments',
      contact: {
        name: 'Support',
        email: 'support@healthprofile.com',
      },
    },
    servers: [
      {
        url: 'https://plum-healthprofile-1.onrender.com/api',
        description: 'Development server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      schemas: {
        HealthProfile: {
          type: 'object',
          properties: {
            age: { type: 'number', example: 35 },
            gender: { type: 'string', example: 'male' },
            height_cm: { type: 'number', example: 175 },
            weight_kg: { type: 'number', example: 70 },
            bmi: { type: 'number', example: 22.9 },
            blood_pressure: { type: 'string', example: '120/80' },
            cholesterol_level: { type: 'string', example: 'normal' },
            blood_sugar_level: { type: 'string', example: 'normal' },
            smoker: { type: 'boolean', example: false },
            exercise: { type: 'string', example: '3 times a week' },
            diet: { type: 'string', example: 'balanced' },
            sleep_hours: { type: 'number', example: 7 },
            stress_level: { type: 'string', example: 'medium' },
            occupation_type: { type: 'string', example: 'desk job' },
            family_history: {
              type: 'array',
              items: { type: 'string' },
              example: ['diabetes', 'heart disease']
            },
            chronic_conditions: {
              type: 'array',
              items: { type: 'string' },
              example: ['hypertension']
            },
            medications: {
              type: 'array',
              items: { type: 'string' },
              example: ['Lisinopril 10mg']
            },
            allergies: {
              type: 'array',
              items: { type: 'string' },
              example: ['penicillin']
            },
            mental_health_status: { type: 'string', example: 'good' },
            depression_anxiety_screening: { type: 'boolean', example: false },
            alcohol_consumption: { type: 'string', example: 'occasionally' },
          },
        },
        Error: {
          type: 'object',
          properties: {
            status: { type: 'string', example: 'error' },
            message: { type: 'string', example: 'Error message' },
            code: { type: 'number', example: 400 },
            details: { type: 'object' },
          },
        },
      },
    },
  },
  // Path to the API docs
  apis: [
    join(__dirname, '../routes/*.js'),
    join(__dirname, '../routes/health/*.js'),
  ],
};

const specs = swaggerJsdoc(options);

export default specs;
