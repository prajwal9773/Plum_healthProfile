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
