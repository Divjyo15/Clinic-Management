# Clinic API

Node.js 20+, Express 5, MySQL, Multer, JWT.

## Run with Docker
    docker compose up --build

## Run locally
    npm install
    cp .env.example .env        # set DB_PASSWORD and JWT_SECRET
    mysql -u root -p -e "CREATE DATABASE clinic"
    mysql -u root -p clinic < database/schema.sql
    npm start

API: http://localhost:3000 . Swagger UI: `/api-docs`.

## Documentation
- `docs/swagger.yaml`
- `docs/postman_collection.json` (run Login first; the token is saved automatically)

## Access rules
- A doctor can read a patient's profile, reports and notes only with an ACCEPTED or COMPLETED appointment with that patient.
- Status flow: REQUESTED -> ACCEPTED or REJECTED; ACCEPTED -> COMPLETED.
- Only the assigned doctor changes status. Completion requires a note on that appointment.

## Email
Set the `SMTP_*` variables to send mail. Without `SMTP_HOST`, emails are not sent; a log line is printed. Mail errors are logged and never roll back data.

## Design choices
- One `users` table for both roles.
- Files are stored on local disk with random names; type is checked by extension, MIME type and file signature.
