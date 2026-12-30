const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs/promises');
const { httpError } = require('../utils/helpers');

const UPLOAD_DIR = path.join(__dirname, '../../uploads');
const TYPES = { '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };
const SIGNATURES = { 'application/pdf': '25504446', 'image/jpeg': 'ffd8ff', 'image/png': '89504e47' };

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    // Random name: the client's filename is never used on disk
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const ok = TYPES[path.extname(file.originalname).toLowerCase()] === file.mimetype;
    cb(ok ? null : httpError(400, 'Only PDF, JPG/JPEG and PNG files are allowed'), ok);
  },
});

// Extension and MIME type can be faked, so check the first bytes of the saved file too
const verifyContent = async (file) => {
  const handle = await fs.open(file.path);
  const { buffer } = await handle.read(Buffer.alloc(4), 0, 4, 0);
  await handle.close();
  return buffer.toString('hex').startsWith(SIGNATURES[file.mimetype]);
};

module.exports = { upload, verifyContent, UPLOAD_DIR };
