const nodemailer = require('nodemailer');

const transport = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_PORT === '465',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : nodemailer.createTransport({ jsonTransport: true });

// Not awaited by callers and never throws: a mail failure cannot undo a saved change
module.exports = (to, subject, body) => {
  transport
    .sendMail({ from: process.env.MAIL_FROM, to, subject, text: body })
    .then(() => console.log(`Email ${process.env.SMTP_HOST ? 'sent' : 'logged (SMTP not set)'}: ${subject} -> ${to}`))
    .catch((err) => console.error('Email failed:', err.message));
};
