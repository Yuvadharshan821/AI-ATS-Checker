/**
 * Document & Resume Parser Service
 * Extracts text from supported resume documents.
 */

const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const path = require('path');

const {
  supportedExtensions
} = require('../config/atsConfig');

class ResumeParser {

  /**
   * Parse document buffer
   */
  async parseBuffer(buffer, fileName) {

    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw new Error('Received empty or invalid file buffer.');
    }

    const ext = path.extname(fileName || '').toLowerCase();

    if (!supportedExtensions.includes(ext)) {
      throw new Error(
        `Unsupported file format "${ext || 'unknown'}". ` +
        `Supported formats: ${supportedExtensions.join(', ')}.`
      );
    }

    switch (ext) {

      case '.pdf':
        return await this.parsePdf(buffer);

      case '.docx':
        return await this.parseDocx(buffer);

      case '.txt':
      case '.md':
      case '.text':
        return this.parsePlainText(buffer);

      default:
        throw new Error('Unsupported document format.');
    }
  }

  /**
   * Parse PDF document
   */
  async parsePdf(buffer) {

    try {

      const data = await pdfParse(buffer);

      const text = this.cleanText(data.text);

      if (text.length < 20) {
        throw new Error(
          'PDF appears empty or contains scanned images. ' +
          'Please upload a PDF with selectable text.'
        );
      }

      return text;

    } catch (err) {

      throw new Error(
        'Failed to parse PDF document: ' + err.message
      );

    }
  }

  /**
   * Parse DOCX document
   */
  async parseDocx(buffer) {

    try {

      const result = await mammoth.extractRawText({
        buffer
      });

      const text = this.cleanText(result.value);

      if (text.length < 20) {
        throw new Error(
          'Word document appears empty.'
        );
      }

      return text;

    } catch (err) {

      throw new Error(
        'Failed to parse DOCX document: ' + err.message
      );

    }
  }

  /**
   * Parse TXT, Markdown and text documents
   */
  parsePlainText(buffer) {

    try {

      const raw = buffer.toString('utf8');

      const text = this.cleanText(raw);

      if (text.length < 10) {
        throw new Error('Text document appears empty.');
      }

      return text;

    } catch (err) {

      throw new Error(
        'Failed to parse text document: ' + err.message
      );

    }
  }

  /**
   * Normalize extracted text
   */
  cleanText(text) {

    if (!text || typeof text !== 'string') {
      return '';
    }

    return text
      .replace(/^\uFEFF/, '')
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/\u0000/g, '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
}

module.exports = new ResumeParser();