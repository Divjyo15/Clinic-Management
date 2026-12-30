const router = require('express').Router();
const db = require('../config/db');
const { authenticate } = require('../middleware/auth');

router.get('/', authenticate, async (req, res) => {
  const search = typeof req.query.specialization === 'string' ? req.query.specialization : '';
  const [rows] = await db.execute(
    "SELECT id, name, specialization FROM users WHERE role = 'DOCTOR' AND specialization LIKE ? ORDER BY name LIMIT 100",
    [`%${search}%`]
  );
  res.json(rows);
});

module.exports = router;
