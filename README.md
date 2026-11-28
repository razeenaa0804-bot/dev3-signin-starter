# Dev3 Studio — Sign-in Experience

A React and Node.js sign-in application built for the Dev3 Studio practice task. It includes account registration, authenticator-app two-factor authentication (2FA), persistent sessions, recovery codes, password reset, and a protected dashboard.

## Features

- Account registration with email validation and a minimum 12-character password.
- Password hashing with `bcryptjs` (12 salt rounds); plain-text passwords are not stored.
- Authenticator-app TOTP setup using a QR code (compatible with Google Authenticator, Microsoft Authenticator and other TOTP apps).
- Second-factor verification at sign-in.
- Eight one-time recovery codes, stored as hashes; codes can be regenerated after confirming an authenticator code.
- Persistent server-side sessions using a random token in an HttpOnly cookie.
- Forgot/reset password flow. For this practice project, the reset link is printed to the **server terminal**; no email service is configured.
- Protected current-user and dashboard endpoints.
- Input validation with Zod, request rate limiting, Helmet security headers, and generic server error responses.
- SQLite persistence using Node.js built-in `node:sqlite`.

**2FA clarification:** this project uses TOTP codes generated inside an authenticator app. It does not send SMS messages.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | React 19, Vite 7 |
| Backend | Node.js 22.13+, Express 5 |
| Database | SQLite via Node's built-in `node:sqlite` |
| Password hashing | bcryptjs |
| 2FA | otplib (TOTP) and qrcode |
| Validation | Zod |
| Security / middleware | Helmet, cookie-parser, express-rate-limit, Node crypto |

## Requirements

- Node.js **22.13 or newer** (Node 24 is recommended).
- npm (included with Node.js).
- Git and a code editor, or GitHub Codespaces.

Check versions:

```bash
node --version
npm --version
```

## Setup

From the repository root:

1. Install dependencies:

   ```bash
   npm install
   ``

2. Create the server environment file:

   macOS/Linux/Codespaces:
   ```bash
   cp server/.env.example server/.env
   ```

   Windows PowerShell:
   ```powershell
   Copy-Item server/.env.example server/.env
   ```

3. Generate a private 32-byte key:

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

4. Open `server/.env` and replace `PASTE_YOUR_GENERATED_KEY_HERE` in `TOTP_ENCRYPTION_KEY` with the generated 64-character hexadecimal value. Keep this key private. Do not commit `server/.env`.

The example environment file sets the development defaults:

- `PORT=3001`
- `DATABASE_FILE=data/app.db`
- `APP_BASE_URL=http://localhost:5173`
- `NODE_ENV=development`

If using Codespaces and testing password reset, set `APP_BASE_URL` to the browser URL for your forwarded frontend port (5173), so the reset link printed by the server points to the Codespace app rather than localhost.

## Run the application

From the repository root:

```bash
npm run dev
```

This starts both applications:

| Service | Local address | Purpose |
| --- | --- | --- |
| React/Vite | http://localhost:5173 | Frontend |
| Express API | http://localhost:3001 | Backend API |

Open the frontend address in your browser. In GitHub Codespaces, use the Ports tab to open the forwarded frontend port (5173).

You can also start each service separately:

```bash
npm run dev:server
npm run dev:client
```

## First-time use

1. Choose **Create one** and register with a valid email address and a password of at least 12 characters.
2. Scan the displayed QR code with an authenticator app, or enter the manual secret in that app.
3. Enter the current six-digit authenticator code to finish enabling 2FA.
4. Save the recovery codes somewhere secure. Each recovery code can be used once.
5. Sign out and sign in again using your email and password, followed by a current authenticator code (or an unused recovery code).

For password reset, choose **Forgot your password?**. The reset link is printed in the server terminal in this development build. Open that link in the browser, enter a new password of at least 12 characters, and sign in again.

## API routes

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | API and SQLite health check |
| POST | `/api/auth/register` | Create an account and start 2FA setup |
| POST | `/api/auth/resume-2fa` | Resume incomplete authenticator setup after credential verification |
| POST | `/api/auth/setup-2fa` | Verify first TOTP code, enable 2FA and create a session |
| POST | `/api/auth/login` | Verify password and then TOTP or recovery code |
| GET | `/api/auth/me` | Return the signed-in user (protected) |
| POST | `/api/auth/logout` | Delete the current session and clear the cookie |
| POST | `/api/auth/recovery-codes` | Replace recovery codes after TOTP verification (protected) |
| POST | `/api/auth/forgot-password` | Generate a time-limited reset link (printed in server terminal) |
| POST | `/api/auth/reset-password` | Validate reset token and update password |
| GET | `/api/dashboard` | Example protected dashboard endpoint |

Unknown API routes return a JSON 404 response. Protected routes return HTTP 401 when no valid session exists.

## Project structure

```text
client/
  src/
    App.jsx          React screens, state, forms and user interactions
    api.js           Starter API helper (the current App.jsx has its own request helper)
    main.jsx         React entry point
    index.css        Global styles
  vite.config.js     Development proxy for /api requests
server/
  src/
    index.js         Express configuration, middleware and API routes
    db.js            SQLite connection, tables and indexes
    security.js      Token, TOTP, encryption and recovery-code helpers
  .env.example       Safe environment-variable template
  data/              SQLite database created automatically
README.md
DECISION_LOG.md
```

## Data and security notes

- SQLite creates `server/data/app.db` automatically. The database and its journal files are excluded from Git.
- Passwords are hashed with bcryptjs. TOTP secrets are encrypted using AES-256-GCM; the encryption key is held in the uncommitted environment file.
- Session tokens and recovery codes are stored as SHA-256 hashes in SQLite, not as their raw values.
- The session cookie is HttpOnly, SameSite=Lax, and has a 30-day expiry. The Secure flag is enabled when `NODE_ENV=production`.
- Rate limits are configured for registration, 2FA setup, login, password-reset requests and password-reset attempts.
- Password reset links are logged to the server console for this exercise; this is not an email delivery implementation.
- This is a learning/practice project, not a production-ready authentication service. A production deployment would need HTTPS, secure secret management, a reviewed CSRF strategy, monitoring, backups, automated security tests and a carefully designed recovery/support process.

## Testing checklist

Before submission, verify the actual current version:

- [ ] `npm install` completes.
- [ ] `npm run build -w client` completes.
- [ ] `npm run dev` starts both services.
- [ ] `GET /api/health` returns `status: "ok"`.
- [ ] New registration succeeds; duplicate email is rejected.
- [ ] QR code scans and a correct TOTP code completes setup; an incorrect code is rejected.
- [ ] Login rejects a wrong password and requires the second factor after a correct password.
- [ ] A wrong TOTP/recovery code is rejected; a correct TOTP or unused recovery code signs in.
- [ ] Refreshing while signed in restores the session.
- [ ] Logout removes access; `/api/auth/me` and `/api/dashboard` reject unauthenticated requests.
- [ ] Recovery-code regeneration requires a valid TOTP code and invalidates the previous set.
- [ ] Password reset link appears in the server terminal, expires, and can only be used once.
- [ ] Confirm `.env`, database files and secrets are not tracked by Git.

## Notes for the reviewer

Use a compatible authenticator app for TOTP. The project does not require an SMS provider. The password-reset flow deliberately prints its reset link to the server terminal, as allowed by the task brief, instead of sending a real email.
