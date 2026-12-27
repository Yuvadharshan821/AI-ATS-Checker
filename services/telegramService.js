/**
 * Telegram Service
 * Handles file validation and downloading.
 */

const axios = require('axios');
const path = require('path');

const {
  maxFileSizeMB,
  supportedExtensions
} = require('../config/atsConfig');

class TelegramService {

  /**
   * Download and validate a Telegram document
   */
  async downloadFile(bot, fileId, originalFileName) {

    const maxBytes = maxFileSizeMB * 1024 * 1024;

    try {

      // Validate file ID
      if (!fileId) {
        throw new Error('Invalid Telegram file ID.');
      }

      // Validate extension before downloading
      if (originalFileName) {
        this.validateExtension(originalFileName);
      }

      // Retrieve Telegram file information
      const fileInfo = await bot.getFile(fileId);

      if (!fileInfo || !fileInfo.file_path) {
        throw new Error('Unable to retrieve Telegram file information.');
      }

      // Check file size before downloading
      if (fileInfo.file_size > maxBytes) {
        throw new Error(
          `File exceeds the maximum size of ${maxFileSizeMB}MB.`
        );
      }

      // Determine file name
      const fileName =
        originalFileName || path.basename(fileInfo.file_path);

      this.validateExtension(fileName);

      // Generate Telegram download URL
      const fileLink = await bot.getFileLink(fileId);

      // Download with size and timeout limits
      const response = await axios.get(fileLink, {
        responseType: 'arraybuffer',
        timeout: 30000,
        maxContentLength: maxBytes,
        maxBodyLength: maxBytes
      });

      const buffer = Buffer.from(response.data);

      // Validate downloaded content
      if (buffer.length === 0) {
        throw new Error('Downloaded file is empty.');
      }

      if (buffer.length > maxBytes) {
        throw new Error(
          `Downloaded file exceeds ${maxFileSizeMB}MB.`
        );
      }

      return {
        buffer,
        fileName
      };

    } catch (err) {

      // Avoid exposing Telegram download URLs or bot tokens
      if (err.isAxiosError) {

        if (err.code === 'ECONNABORTED') {
          throw new Error(
            'File download timed out. Please try again.'
          );
        }

        throw new Error(
          'Unable to download the file. Check your connection and try again.'
        );
      }

      throw new Error(
        `Telegram file download failed: ${err.message}`
      );
    }
  }

  /**
   * Validate supported file extensions
   */
  validateExtension(fileName) {

    const ext = path.extname(fileName || '').toLowerCase();

    if (!supportedExtensions.includes(ext)) {
      throw new Error(
        `Unsupported file format "${ext || 'unknown'}". ` +
        `Supported formats: ${supportedExtensions.join(', ')}.`
      );
    }

    return true;
  }
}

module.exports = new TelegramService();