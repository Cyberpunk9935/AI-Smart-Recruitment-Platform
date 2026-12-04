import multer from 'multer';
import { Request } from 'express';

// Store files in memory buffer for fast direct parsing
const storage = multer.memoryStorage();

const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimeTypes = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
    'text/plain',
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/bmp',
    'image/tiff',
    'application/octet-stream',
  ];

  const allowedExtensions = ['.pdf', '.docx', '.doc', '.txt', '.png', '.jpg', '.jpeg', '.webp', '.bmp', '.tif', '.tiff'];
  const hasValidExtension = allowedExtensions.some(ext =>
    file.originalname.toLowerCase().endsWith(ext)
  );

  if (allowedMimeTypes.includes(file.mimetype) || hasValidExtension) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file format. Please upload a PDF, DOCX, TXT, or scanned image (PNG/JPG/WEBP).'));
  }
};

export const uploadResume = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter,
});

export default uploadResume;
