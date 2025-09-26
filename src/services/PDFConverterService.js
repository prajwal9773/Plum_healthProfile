import pdf2pic from 'pdf2pic';
import path from 'path';
import fs from 'fs/promises';
import logger from '../utils/logger.js';

class PDFConverterService {
  constructor() {
    this.isAvailable = true;
    this.checkAvailability();
  }

  async checkAvailability() {
    try {
      // Test if pdf2pic is available
      const convert = pdf2pic.fromPath('dummy.pdf');
      this.isAvailable = true;
      logger.info('PDF Converter Service is available');
    } catch (error) {
      this.isAvailable = false;
      logger.warn('PDF Converter Service not available', { error: error.message });
    }
  }

  async convertPdfToImages(pdfPath, outputDir) {
    if (!this.isAvailable) {
      throw new Error('PDF Converter Service not available');
    }

    try {
      // Ensure output directory exists
      await fs.mkdir(outputDir, { recursive: true });

      const baseName = path.basename(pdfPath, '.pdf');
      
      // Configure pdf2pic
      const convert = pdf2pic.fromPath(pdfPath, {
        density: 200,           // Output resolution (DPI)
        saveFilename: baseName,
        savePath: outputDir,
        format: 'png',
        width: 2000,           // Max width
        height: 2000,          // Max height
        quality: 100
      });

      // Convert all pages
      logger.info('Starting PDF conversion', { pdfPath, outputDir });
      const results = await convert.bulk(-1, { responseType: 'image' });

      // Get the file paths
      const imageFiles = results.map(result => result.path).filter(Boolean);
      
      logger.info(`PDF converted to ${imageFiles.length} images`, { imageFiles });
      return imageFiles;

    } catch (error) {
      logger.error('Error converting PDF to images with pdf2pic', { 
        error: error.message,
        pdfPath,
        outputDir
      });
      throw error;
    }
  }

  isReady() {
    return this.isAvailable;
  }
}

export default new PDFConverterService();