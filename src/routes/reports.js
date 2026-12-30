const router = require('express').Router();
const path = require('path');
const fs = require('fs/promises');
const db = require('../config/db');
const { authenticate, allow } = require('../middleware/auth');
const { upload, verifyContent, UPLOAD_DIR } = require('../middleware/upload');
const { httpError, text, assertPatientAccess } = require('../utils/helpers');

const findReport = async (id) => {
  const [[report]] = await db.execute('SELECT * FROM reports WHERE id = ?', [id]);
  if (!report) throw httpError(404, 'Report not found');
  return report;
};

router.use(authenticate);

router.post('/', allow('PATIENT'), upload.single('file'), async (req, res) => {
  if (!req.file) throw httpError(400, 'file is required');
  try {
    const title = text(req.body?.title, 'title', 150);
    if (!(await verifyContent(req.file))) throw httpError(400, 'File content does not match its type');
    const [result] = await db.execute(
      'INSERT INTO reports (patient_id, title, file_name, mime_type) VALUES (?, ?, ?, ?)',
      [req.user.id, title, req.file.filename, req.file.mimetype]
    );
    res.status(201).json({ id: result.insertId, title });
  } catch (err) {
    await fs.rm(req.file.path, { force: true }); // no orphan files
    throw err;
  }
});

// Patient: own reports. Doctor: pass ?patient_id=
router.get('/', async (req, res) => {
  const patientId = req.user.role === 'PATIENT' ? req.user.id : Number(req.query.patient_id);
  if (!Number.isInteger(patientId)) throw httpError(400, 'patient_id is required');
  await assertPatientAccess(req.user, patientId);
  const [rows] = await db.execute('SELECT id, patient_id, title, mime_type, created_at FROM reports WHERE patient_id = ? ORDER BY id DESC', [patientId]);
  res.json(rows);
});

router.get('/:id/download', async (req, res, next) => {
  const report = await findReport(req.params.id);
  await assertPatientAccess(req.user, report.patient_id);
  const name = report.title.replace(/[^\w\- ]/g, '_') + path.extname(report.file_name);
  res.download(path.join(UPLOAD_DIR, report.file_name), name, (err) => {
    if (err && !res.headersSent) next(httpError(404, 'File not found'));
  });
});

router.delete('/:id', allow('PATIENT'), async (req, res) => {
  const report = await findReport(req.params.id);
  if (report.patient_id !== req.user.id) throw httpError(403, 'This report is not yours');
  await fs.rm(path.join(UPLOAD_DIR, report.file_name), { force: true });
  await db.execute('DELETE FROM reports WHERE id = ?', [report.id]);
  res.status(204).end();
});

module.exports = router;
