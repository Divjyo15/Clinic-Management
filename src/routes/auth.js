const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const { httpError, text } = require('../utils/helpers');

router.post('/register', async (req, res) => {
  const body = req.body ?? {};
  const name = text(body.name, 'name', 100);
  const email = text(body.email, 'email', 150).toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw httpError(400, 'email is invalid');
  const password = body.password;
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
    throw httpError(400, 'password must be 8 to 72 characters');
  }
  const role = body.role;
  if (!['PATIENT', 'DOCTOR'].includes(role)) throw httpError(400, 'role must be PATIENT or DOCTOR');
  const specialization = role === 'DOCTOR' ? text(body.specialization, 'specialization', 100) : null;

  const hash = await bcrypt.hash(password, 10);
  const [result] = await db.execute(
    'INSERT INTO users (name, email, password_hash, role, specialization) VALUES (?, ?, ?, ?, ?)',
    [name, email, hash, role, specialization]
  );
  res.status(201).json({ id: result.insertId, name, email, role, specialization });
});

router.post('/login', async (req, res) => {
  const email = text(req.body?.email, 'email', 150).toLowerCase();
  const password = text(req.body?.password, 'password', 72) && req.body.password;
  const [[user]] = await db.execute('SELECT id, role, password_hash FROM users WHERE email = ?', [email]);
  // Same message for both cases, so attackers cannot discover registered emails
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw httpError(401, 'Invalid email or password');
  }
  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });
  res.json({ token, user: { id: user.id, role: user.role } });
});

module.exports = router;
