import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import multer from 'multer';
import { AppError } from '../utils/AppError.js';

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(
        new AppError(
          `Unsupported file type: ${file.mimetype}. Allowed: PDF, PNG, JPEG, WEBP.`,
          400,
          'INVALID_FILE_TYPE'
        )
      );
    }
    cb(null, true);
  },
});

export const uploadSingleInvoice = upload.single('file');

/**
 * Computes SHA-256 hash of a file buffer and persists it safely under server/uploads.
 */
export async function persistUploadedFile(file) {
  const fileHash = crypto.createHash('sha256').update(file.buffer).digest('hex');
  await fs.mkdir(UPLOADS_DIR, { recursive: true });

  const ext = path.extname(file.originalname || '').toLowerCase() || '.bin';
  const safeBase = path
    .basename(file.originalname || 'invoice', ext)
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 48);
  const storedFilename = `${fileHash.slice(0, 16)}-${safeBase}${ext}`;
  const fullPath = path.join(UPLOADS_DIR, storedFilename);

  await fs.writeFile(fullPath, file.buffer);

  return {
    fileHash,
    fileUrl: `/uploads/${storedFilename}`,
    storedFilename,
  };
}
