const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
]);

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.gif', '.webp']);

const MAX_FILE_SIZE = Number(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024; // 5MB default

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function createStorage(subfolder) {
  const destDir = path.join(__dirname, '..', 'uploads', subfolder);
  ensureDir(destDir);

  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureDir(destDir);
      cb(null, destDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.jpg';
      const uniqueName = `${subfolder.slice(0, -1)}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;
      cb(null, uniqueName);
    },
  });
}

function imageFileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mimeOk = ALLOWED_MIME_TYPES.has((file.mimetype || '').toLowerCase());
  const extOk = ALLOWED_EXTENSIONS.has(ext);

  if (mimeOk && extOk) {
    return cb(null, true);
  }
  const err = new Error('Invalid image format. Only JPEG, PNG, GIF, and WebP images are allowed.');
  err.statusCode = 400;
  return cb(err, false);
}

const uploadPostImage = multer({
  storage: createStorage('posts'),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: imageFileFilter,
}).single('image');

const uploadAvatarImage = multer({
  storage: createStorage('avatars'),
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: imageFileFilter,
}).single('avatar');

/**
 * Safely deletes a user-uploaded file inside /uploads (never deletes demo assets or paths outside /uploads).
 */
function safeDeleteUpload(publicPath) {
  try {
    if (!publicPath || typeof publicPath !== 'string') return;
    if (!publicPath.startsWith('/uploads/')) return;
    const baseName = path.basename(publicPath);
    if (baseName.startsWith('demo-')) return;

    const uploadsRoot = path.resolve(__dirname, '..', 'uploads');
    const resolved = path.resolve(__dirname, '..', publicPath.replace(/^\/+/, ''));
    if (!resolved.startsWith(uploadsRoot + path.sep)) return;

    if (fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
  } catch (_err) {
    // Do not fail request if cleanup cannot delete file
  }
}

module.exports = { uploadPostImage, uploadAvatarImage, safeDeleteUpload, MAX_FILE_SIZE };
