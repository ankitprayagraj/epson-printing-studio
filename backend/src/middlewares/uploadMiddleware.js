import path from 'node:path';
import multer from 'multer';
import {
  ALLOWED_PRINTABLE_EXTENSIONS,
  MAX_UPLOAD_FILE_BYTES
} from '../config/epsonConstants.js';
import { ApiError } from '../utils/ApiError.js';

function getLowercaseExtension(filename = '') {
  return path.extname(filename).replace(/^\./, '').toLowerCase();
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_FILE_BYTES,
    files: 1
  },
  fileFilter(_req, file, callback) {
    const extension = getLowercaseExtension(file.originalname);
    if (!ALLOWED_PRINTABLE_EXTENSIONS.includes(extension)) {
      return callback(
        new ApiError(
          415,
          'unsupported_media_type',
          `Unsupported file extension ".${extension || 'unknown'}". Allowed extensions: ${ALLOWED_PRINTABLE_EXTENSIONS.join(', ')}.`
        )
      );
    }
    return callback(null, true);
  }
});

/**
 * Single-file upload middleware enforcing Appendix G formats and Epson's 20 MB limit.
 */
export const uploadSinglePrintFile = upload.single('file');
