const router = require('express').Router();
const db = require('../config/db');
const { authenticate, allow } = require('../middleware/auth');
const { httpError, text, isoDate, assertPatientAccess } = require('../utils/helpers');

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const getProfile = async (id) => {
  const [[profile]] = await db.execute(
    "SELECT id, name, email, date_of_birth, blood_group, allergies FROM users WHERE id = ? AND role = 'PATIENT'",
    [id]
  );
  if (!profile) throw httpError(404, 'Patient not found');
  return profile;
};

router.use(authenticate);

router.get('/me', allow('PATIENT'), async (req, res) => res.json(await getProfile(req.user.id)));

router.patch('/me', allow('PATIENT'), async (req, res) => {
  const body = req.body ?? {};
  const updates = {};
  if (body.date_of_birth !== undefined) {
    updates.date_of_birth = isoDate(body.date_of_birth, 'date_of_birth');
    if (updates.date_of_birth > new Date().toISOString().slice(0, 10)) throw httpError(400, 'date_of_birth cannot be in the future');
  }
  if (body.blood_group !== undefined) {
    if (!BLOOD_GROUPS.includes(body.blood_group)) throw httpError(400, `blood_group must be one of ${BLOOD_GROUPS.join(', ')}`);
    updates.blood_group = body.blood_group;
  }
  if (body.allergies !== undefined) updates.allergies = text(body.allergies, 'allergies', 1000);

  const columns = Object.keys(updates); // fixed names set above, never user input
  if (!columns.length) throw httpError(400, 'Nothing to update');
  await db.execute(`UPDATE users SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE id = ?`, [...Object.values(updates), req.user.id]);
  res.json(await getProfile(req.user.id));
});

router.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  await assertPatientAccess(req.user, id);
  res.json(await getProfile(id));
});

module.exports = router;
