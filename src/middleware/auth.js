const jwt = require('jsonwebtoken');
const { httpError } = require('../utils/helpers');

const authenticate = (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw httpError(401, 'Authentication required');
  try {
    const { id, role } = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id, role };
  } catch {
    throw httpError(401, 'Invalid or expired token');
  }
  next();
};

const allow = (role) => (req, res, next) => {
  if (req.user.role !== role) throw httpError(403, `Only a ${role} can do this`);
  next();
};

module.exports = { authenticate, allow };
