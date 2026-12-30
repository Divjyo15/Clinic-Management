const router = require('express').Router();
const db = require('../config/db');
const sendMail = require('../utils/mailer');
const { authenticate, allow } = require('../middleware/auth');
const { httpError, text, isoDate, assertPatientAccess } = require('../utils/helpers');

// Allowed transitions: new status -> required current status
const TRANSITIONS = { ACCEPTED: 'REQUESTED', REJECTED: 'REQUESTED', COMPLETED: 'ACCEPTED' };

const findAppointment = async (id) => {
  const [[row]] = await db.execute('SELECT * FROM appointments WHERE id = ?', [id]);
  if (!row) throw httpError(404, 'Appointment not found');
  return row;
};

router.use(authenticate);

router.post('/', allow('PATIENT'), async (req, res) => {
  const body = req.body ?? {};
  const doctorId = Number(body.doctor_id);
  const date = isoDate(body.date, 'date');
  const reason = text(body.reason, 'reason', 500);
  if (date < new Date().toISOString().slice(0, 10)) throw httpError(400, 'date cannot be in the past');
  if (!Number.isInteger(doctorId)) throw httpError(400, 'doctor_id is required');
  const [[doctor]] = await db.execute("SELECT email FROM users WHERE id = ? AND role = 'DOCTOR'", [doctorId]);
  if (!doctor) throw httpError(404, 'Doctor not found');

  const [result] = await db.execute(
    'INSERT INTO appointments (patient_id, doctor_id, appointment_date, reason) VALUES (?, ?, ?, ?)',
    [req.user.id, doctorId, date, reason]
  );
  sendMail(doctor.email, 'New appointment request', `You have a new appointment request for ${date}.`);
  res.status(201).json(await findAppointment(result.insertId));
});

router.get('/', async (req, res) => {
  const column = req.user.role === 'DOCTOR' ? 'doctor_id' : 'patient_id';
  const [rows] = await db.execute(`SELECT * FROM appointments WHERE ${column} = ? ORDER BY appointment_date DESC, id DESC`, [req.user.id]);
  res.json(rows);
});

router.patch('/:id/status', allow('DOCTOR'), async (req, res) => {
  const status = req.body?.status;
  if (!Object.hasOwn(TRANSITIONS, status)) throw httpError(400, 'status must be ACCEPTED, REJECTED or COMPLETED');
  const appointment = await findAppointment(req.params.id);
  if (appointment.doctor_id !== req.user.id) throw httpError(403, 'This appointment is not assigned to you');

  if (status === 'COMPLETED') {
    const [notes] = await db.execute('SELECT 1 FROM doctor_notes WHERE appointment_id = ? LIMIT 1', [appointment.id]);
    if (!notes.length) throw httpError(409, 'Add a doctor note before completing the appointment');
  }

  // Current status is part of WHERE, so two parallel requests cannot both succeed
  const [result] = await db.execute('UPDATE appointments SET status = ? WHERE id = ? AND status = ?', [status, appointment.id, TRANSITIONS[status]]);
  if (!result.affectedRows) throw httpError(409, `Only a ${TRANSITIONS[status]} appointment can be marked ${status}`);

  if (status !== 'COMPLETED') {
    // The status is already saved; a failure while notifying must not fail the request
    try {
      const [[patient]] = await db.execute('SELECT email FROM users WHERE id = ?', [appointment.patient_id]);
      sendMail(patient.email, `Appointment ${status.toLowerCase()}`, `Your appointment on ${appointment.appointment_date} was ${status.toLowerCase()}.`);
    } catch (err) {
      console.error('Notification failed:', err.message);
    }
  }
  res.json({ ...appointment, status });
});

router.post('/:id/notes', allow('DOCTOR'), async (req, res) => {
  const note = text(req.body?.note, 'note', 5000);
  const appointment = await findAppointment(req.params.id);
  if (appointment.doctor_id !== req.user.id) throw httpError(403, 'This appointment is not assigned to you');
  if (!['ACCEPTED', 'COMPLETED'].includes(appointment.status)) throw httpError(409, 'Notes need an accepted appointment');
  const [result] = await db.execute('INSERT INTO doctor_notes (appointment_id, note) VALUES (?, ?)', [appointment.id, note]);
  res.status(201).json({ id: result.insertId, appointment_id: appointment.id, note });
});

router.get('/:id/notes', async (req, res) => {
  const appointment = await findAppointment(req.params.id);
  await assertPatientAccess(req.user, appointment.patient_id);
  const [rows] = await db.execute('SELECT * FROM doctor_notes WHERE appointment_id = ? ORDER BY id', [appointment.id]);
  res.json(rows);
});

module.exports = router;
