# 🏗️ Architecture

## System Overview

```mermaid
graph TB
    %% Input Layer
    Client[Client Apps] --> API[Express API]
    Upload[File Upload] --> API
    
    %% Core Processing
    API --> Health[HealthProfileService]
    Health --> AI[AI Service]
    Health --> OCR[OCR Service]
    Health --> PDF[PDF Converter]
    
    %% External Services
    AI --> Gemini[Google Gemini 2.5]
    OCR --> Tesseract[Tesseract OCR]
    PDF --> Tools[PDF Tools]
    
    %% Storage
    Health --> Files[(File Storage)]
    Health --> Profiles[(User Profiles)]
    
    %% Processing Pipeline
    Health --> Step1[1. Parse Input]
    Step1 --> Step2[2. Extract Factors]
    Step2 --> Step3[3. Classify Risk]
    Step3 --> Step4[4. Recommendations]
    
    %% Styling
    classDef default fill:#ffffff,stroke:#000000,stroke-width:2px,color:#000000
    classDef storage fill:#f5f5f5,stroke:#000000,stroke-width:2px,color:#000000
    
    class Files,Profiles storage
```

## Core Components

### 🔧 Service Layer
- **HealthProfileService**: Main orchestrator handling the 4-step processing pipeline
- **AIService**: Google Gemini integration for intelligent analysis with fallback mechanisms  
- **OCRService**: Text extraction from images/PDFs using Tesseract
- **PDFConverterService**: PDF to image conversion for OCR processing

### 🌐 API Endpoints
- **Step-by-step**: `/parse`, `/extract-factors`, `/classify-risk`, `/recommend`
- **Complete processing**: `/process-steps` (all 4 steps in sequence)
- **Legacy support**: `/process`, `/process/form`, `/process/file`
- **Profile management**: `/profile/:id`, `/ask` (AI assistant)

### 🔄 Processing Pipeline

| Step | Function | Input | Output |
|------|----------|-------|--------|
| 1 | **Parse Input** | Text/Image/PDF | Structured health data + validation |
| 2 | **Extract Factors** | Health answers | Risk factors array |
| 3 | **Classify Risk** | Answers + factors | Risk level + score |
| 4 | **Recommendations** | Risk data | Actionable guidance |

### 📊 Data Flow

```
Input (JSON/File) → Validation → OCR (if needed) → AI Analysis → Risk Scoring → Recommendations → Storage
```

### 🛡️ Resilience Features
- **Fallback mechanisms**: Basic algorithms when AI services unavailable
- **Error handling**: Comprehensive logging and graceful degradation  
- **Input validation**: Guardrails for incomplete data (>50% missing fields)
- **File processing**: Support for images (JPG/PNG) and PDF documents

### 💾 Storage Structure
```
uploads/                 # Temporary file storage
├── converted/          # PDF conversion cache
data/
├── profiles/           # User health profiles (JSON)
```

### 🔌 External Dependencies
- **Google Gemini 2.5 Flash**: AI-powered health analysis
- **Tesseract OCR**: Text extraction from documents
- **pdftoppm/pdf2pic**: PDF to image conversion

## Tech Stack
- **Backend**: Node.js, Express.js
- **AI/ML**: Google Generative AI (Gemini)
- **Document Processing**: Tesseract OCR, PDF utilities
- **Storage**: File system (JSON)
- **Documentation**: Swagger/OpenAPI 3.0

# 📚 API Usage Examples

## Step-by-Step Processing

### Step 1: Parse Health Input

**Parse text input:**
```bash
curl -X POST https://plum-healthprofile-1.onrender.com/api/health/parse \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "age": 42,
      "smoker": true,
      "exercise": "rarely",
      "diet": "high sugar",
      "gender": "male",
      "height": 175,
      "weight": 80
    }
  }'
```

**Parse image file:**
```bash
curl -X POST https://plum-healthprofile-1.onrender.com/api/health/parse \
  -F "healthReport=@health-report.jpg"
```

**Expected Response:**
```json
{
  "success": true,
  "step": 1,
  "data": {
    "answers": {
      "age": 42,
      "smoker": true,
      "exercise": "rarely",
      "diet": "high sugar"
    },
    "missing_fields": [],
    "confidence": 0.92
  }
}
```

### Step 2: Extract Risk Factors

```bash
curl -X POST https://plum-healthprofile-1.onrender.com/api/health/extract-factors \
  -H "Content-Type: application/json" \
  -d '{
    "answers": {
      "age": 42,
      "smoker": true,
      "exercise": "rarely",
      "diet": "high sugar"
    }
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "step": 2,
  "data": {
    "factors": ["smoking", "poor diet", "low exercise"],
    "confidence": 0.88
  }
}
```

### Step 3: Classify Risk

```bash
curl -X POST https://plum-healthprofile-1.onrender.com/api/health/classify-risk \
  -H "Content-Type: application/json" \
  -d '{
    "answers": {
      "age": 42,
      "smoker": true,
      "exercise": "rarely",
      "diet": "high sugar"
    },
    "factors": ["smoking", "poor diet", "low exercise"]
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "step": 3,
  "data": {
    "risk_level": "high",
    "score": 78,
    "rationale": ["smoking", "high sugar diet", "low activity"]
  }
}
```

### Step 4: Generate Recommendations

```bash
curl -X POST https://plum-healthprofile-1.onrender.com/api/health/recommend \
  -H "Content-Type: application/json" \
  -d '{
    "risk_level": "high",
    "factors": ["smoking", "poor diet", "low exercise"],
    "score": 78
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "step": 4,
  "data": {
    "risk_level": "high",
    "factors": ["smoking", "poor diet", "low exercise"],
    "recommendations": ["Quit smoking", "Reduce sugar", "Walk 30 mins daily"],
    "status": "ok"
  }
}
```

## Complete Processing

### Process All Steps at Once

**Text input:**
```bash
curl -X POST https://plum-healthprofile-1.onrender.com/api/health/process-steps \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "age": 42,
      "smoker": true,
      "exercise": "rarely",
      "diet": "high sugar",
      "gender": "male",
      "height": 175,
      "weight": 80
    }
  }'
```

**File upload:**
```bash
curl -X POST https://plum-healthprofile-1.onrender.com/api/health/process-steps \
  -F "healthReport=@health-report.pdf"
```

## Profile Management

### Save and Retrieve Profile

**Process with user ID (saves profile):**
```bash
curl -X POST https://plum-healthprofile-1.onrender.com/api/health/process/form \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123",
    "age": 35,
    "gender": "female",
    "height": 165,
    "weight": 70,
    "smoker": false,
    "exerciseFrequency": "weekly"
  }'
```

**Retrieve saved profile:**
```bash
curl -X GET https://plum-healthprofile-1.onrender.com/api/health/profile/user-123
```

## AI Health Assistant

### Ask Health Questions

```bash
curl -X POST https://plum-healthprofile-1.onrender.com/api/health/ask \
  -H "Content-Type: application/json" \
  -d '{
    "question": "What are the health risks associated with smoking?",
    "healthData": {
      "age": 42,
      "smoker": true,
      "riskScore": 78
    }
  }'
```

## Error Handling Examples

### Incomplete Profile (Triggers Guardrail)

```bash
curl -X POST https://plum-healthprofile-1.onrender.com/api/health/parse \
  -H "Content-Type: application/json" \
  -d '{
    "input": {
      "age": 30
    }
  }'
```

**Response:**
```json
{
  "success": true,
  "step": 1,
  "data": {
    "status": "incomplete_profile",
    "reason": ">50% fields missing",
    "missing_fields": ["gender", "height", "weight", "exercise", "diet"],
    "confidence": 0.2
  }
}
```

## Testing Endpoints

### Health Check
```bash
curl -X GET https://plum-healthprofile-1.onrender.com/api/health/status
```

### Specification Compliance Test
```bash
curl -X GET https://plum-healthprofile-1.onrender.com/api/health/test-specification
```

## Response Status Codes

- `200`: Success
- `400`: Invalid request parameters
- `404`: Profile not found
- `500`: Internal server error
- `503`: AI service unavailable
