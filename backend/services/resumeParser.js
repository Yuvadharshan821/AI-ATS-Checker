/**
 * Resume Parser Service
 * Extracts raw text from PDF and DOCX files.
 */
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const path = require('path');

class ResumeParser {
  /**
   * Parse resume buffer into text based on file name / extension
   * @param {Buffer} buffer 
   * @param {string} fileName 
   * @returns {Promise<string>} extractedText
   */
  async parseBuffer(buffer, fileName) {
    if (!buffer || buffer.length === 0) {
      throw new Error('Received empty file buffer.');
    }

    const ext = path.extname(fileName || '').toLowerCase();

    if (ext === '.pdf') {
      return await this.parsePdf(buffer);
    } else if (ext === '.docx' || ext === '.doc') {
      return await this.parseDocx(buffer);
    } else {
      // Fallback detection: try PDF first, then DOCX
      try {
        return await this.parsePdf(buffer);
      } catch (err) {
        try {
          return await this.parseDocx(buffer);
        } catch (innerErr) {
          throw new Error('Unsupported file format. Please upload a .pdf or .docx file.');
        }
      }
    }
  }

  /**
   * Parse PDF buffer
   */
  async parsePdf(buffer) {
    try {
      const data = await pdfParse(buffer);
      const text = this.cleanText(data.text);
      if (!text || text.length < 20) {
        throw new Error('PDF file appears to be empty or contains scanned images without selectable text.');
      }
      return text;
    } catch (err) {
      if (err.message && err.message.includes('scanned')) throw err;
      throw new Error('Failed to parse PDF document: ' + err.message);
    }
  }

  /**
   * Parse DOCX buffer
   */
  async parseDocx(buffer) {
    try {
      const result = await mammoth.extractRawText({ buffer });
      const text = this.cleanText(result.value);
      if (!text || text.length < 20) {
        throw new Error('DOCX file appears to be empty.');
      }
      return text;
    } catch (err) {
      throw new Error('Failed to parse Word (.docx) document: ' + err.message);
    }
  }

  /**
   * Normalize and sanitize extracted text
   */
  cleanText(text) {
    if (!text) return '';
    return text
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
}

module.exports = new ResumeParser();
