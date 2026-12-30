const db = require('../config/db');

const httpError = (status, message) => Object.assign(new Error(message), { status });

// Returns the trimmed string, or throws 400
const text = (value, field, max) => {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw httpError(400, `${field} is required (max ${max} characters)`);
  }
  return value.trim();
};

// Accepts only real calendar dates in YYYY-MM-DD form
const isoDate = (value, field) => {
  const d = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) {
    throw httpError(400, `${field} must be a valid date (YYYY-MM-DD)`);
  }
  return value;
};

// The single access rule: a patient sees own data; a doctor needs an ACCEPTED or COMPLETED appointment
const assertPatientAccess = async (user, patientId) => {
  if (user.role === 'PATIENT' && user.id === patientId) return;
  if (user.role === 'DOCTOR') {
    const [rows] = await db.execute(
      "SELECT 1 FROM appointments WHERE doctor_id = ? AND patient_id = ? AND status IN ('ACCEPTED','COMPLETED') LIMIT 1",
      [user.id, patientId]
    );
    if (rows.length) return;
  }
  throw httpError(403, 'You are not allowed to access this patient');
};

module.exports = { httpError, text, isoDate, assertPatientAccess };
