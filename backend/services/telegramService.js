/**
 * Telegram Service
 * Handles Telegram file downloading and validation.
 */
const axios = require('axios');
const path = require('path');
const { maxFileSizeMB, supportedExtensions } = require('../config/atsConfig');

class TelegramService {
  /**
   * Download a file from Telegram by fileId
   * @param {Object} bot - Telegram Bot instance
   * @param {string} fileId 
   * @param {string} originalFileName 
   * @returns {Promise<{ buffer: Buffer, fileName: string }>}
   */
  async downloadFile(bot, fileId, originalFileName) {
    try {
      // Get file path from Telegram
      const fileInfo = await bot.getFile(fileId);
      
      // Check file size limit
      const maxBytes = maxFileSizeMB * 1024 * 1024;
      if (fileInfo.file_size && fileInfo.file_size > maxBytes) {
        throw new Error(`File size (${(fileInfo.file_size / (1024 * 1024)).toFixed(1)}MB) exceeds the maximum allowed limit of ${maxFileSizeMB}MB.`);
      }

      // Download file stream/buffer
      const fileLink = await bot.getFileLink(fileId);
      const response = await axios.get(fileLink, {
        responseType: 'arraybuffer',
        timeout: 30000
      });

      const buffer = Buffer.from(response.data);

      // Determine fileName
      const fileName = originalFileName || path.basename(fileInfo.file_path) || 'resume.pdf';

      // Validate extension
      const ext = path.extname(fileName).toLowerCase();
      if (!supportedExtensions.includes(ext)) {
        throw new Error(`Unsupported file extension "${ext}". Please upload a PDF (.pdf) or Word document (.docx).`);
      }

      return { buffer, fileName };
    } catch (err) {
      throw new Error(`Telegram file download failed: ${err.message}`);
    }
  }
}

module.exports = new TelegramService();
