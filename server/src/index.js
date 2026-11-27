
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { authenticator } from 'otplib';
import { z } from 'zod';
import { db } from './db.js';

import {
  generateToken,
  hashToken,
  encryptSecret,
  decryptSecret,
  generateTotpSecret,
  verifyTotp,
  generateRecoveryCodes
} from './security.js';

// --------------------------------------------------
// 1. SERVER CONFIGURATION
// --------------------------------------------------

const app = express();

const PORT = Number(process.env.PORT ?? 3001);
const isProduction = process.env.NODE_ENV === 'production';

const APP_BASE_URL =
  process.env.APP_BASE_URL ?? 'http://localhost:5173';

const SESSION_COOKIE = 'dev3_session';
const SESSION_DURATION_DAYS = 30;

app.disable('x-powered-by');

app.use(helmet());
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

// --------------------------------------------------
// 2. RATE LIMITERS
// --------------------------------------------------

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Too many registration attempts. Please try again later.'
  }
});

const setup2faLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Too many 2FA setup attempts. Please try again later.'
  }
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Too many login attempts. Please try again later.'
  }
});

const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Too many password reset requests. Please try again later.'
  }
});

const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    error: 'Too many password reset attempts. Please try again later.'
  }
});

// --------------------------------------------------
// 3. INPUT VALIDATION
// --------------------------------------------------

const registerSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128)
});

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128)
});

const setupSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
  code: z.string().regex(/^\d{6}$/)
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
  code: z.string().regex(/^\d{6}$/).optional(),
  recoveryCode: z.string().min(10).max(64).optional()
}).refine(
  data => !(data.code && data.recoveryCode),
  {
    message: 'Use either an authenticator code or a recovery code.'
  }
);

const codeSchema = z.object({
  code: z.string().regex(/^\d{6}$/)
});

// --------------------------------------------------
// 4. SESSION MANAGEMENT
// --------------------------------------------------

function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000
  });
}

function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/'
  });
}

function createSession(userId, res) {
  const token = generateToken();

  const expiresAt = new Date(
    Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  db.prepare(`
    INSERT INTO sessions (user_id, token_hash, expires_at)
    VALUES (?, ?, ?)
  `).run(userId, hashToken(token), expiresAt);

  setSessionCookie(res, token);
}

function getAuthenticatedUser(req) {
  const token = req.cookies[SESSION_COOKIE];

  if (!token) {
    return null;
  }

  const session = db.prepare(`
    SELECT
      users.id,
      users.email,
      sessions.id AS session_id
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ?
      AND sessions.expires_at > ?
      AND users.two_factor_enabled = 1
  `).get(
    hashToken(token),
    new Date().toISOString()
  );

  return session ?? null;
}

function requireAuth(req, res, next) {
  const user = getAuthenticatedUser(req);

  if (!user) {
    clearSessionCookie(res);

    return res.status(401).json({
      error: 'Please sign in.'
    });
  }

  req.user = user;
  next();
}

// --------------------------------------------------
// 5. RECOVERY CODE MANAGEMENT
// --------------------------------------------------

function createRecoveryCodes(userId) {
  const codes = generateRecoveryCodes();

  const insert = db.prepare(`
    INSERT INTO recovery_codes (user_id, code_hash)
    VALUES (?, ?)
  `);

  for (const code of codes) {
    insert.run(userId, hashToken(code));
  }

  return codes;
}

function consumeRecoveryCode(userId, code) {
  const codeHash = hashToken(
    code.trim().toUpperCase()
  );

  db.exec('BEGIN IMMEDIATE');

  try {
    const recovery = db.prepare(`
      SELECT id
      FROM recovery_codes
      WHERE user_id = ?
        AND code_hash = ?
        AND used_at IS NULL
    `).get(userId, codeHash);

    if (!recovery) {
      db.exec('ROLLBACK');
      return false;
    }

    db.prepare(`
      UPDATE recovery_codes
      SET used_at = datetime('now')
      WHERE id = ?
        AND used_at IS NULL
    `).run(recovery.id);

    db.exec('COMMIT');

    return true;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

// --------------------------------------------------
// 6. AUTHENTICATOR SETUP HELPER
// --------------------------------------------------

async function createAuthenticatorSetup(email, secret) {
  const otpauth = authenticator.keyuri(
    email,
    'Dev3 Sign-in Practice',
    secret
  );

  const qrCode = await QRCode.toDataURL(otpauth);

  return {
    qrCode,
    manualSecret: secret
  };
}

// --------------------------------------------------
// 7. HEALTH CHECK
// --------------------------------------------------

app.get('/api/health', (req, res) => {
  const { version } = db.prepare(
    'SELECT sqlite_version() AS version'
  ).get();

  res.json({
    status: 'ok',
    sqlite: version,
    time: new Date().toISOString()
  });
});

// --------------------------------------------------
// 8. USER REGISTRATION
// --------------------------------------------------

app.post(
  '/api/auth/register',
  registerLimiter,
  async (req, res, next) => {
    try {
      const parsed = registerSchema.safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          error: 'Enter a valid email and a password of at least 12 characters.'
        });
      }

      const email = parsed.data.email.toLowerCase();

      const existing = db.prepare(`
        SELECT id
        FROM users
        WHERE email = ?
      `).get(email);

      if (existing) {
        return res.status(409).json({
          error: 'An account with this email already exists.'
        });
      }

      const passwordHash = await bcrypt.hash(
        parsed.data.password,
        12
      );

      const secret = generateTotpSecret();

      const result = db.prepare(`
        INSERT INTO users (
          email,
          password_hash,
          totp_secret_encrypted
        )
        VALUES (?, ?, ?)
      `).run(
        email,
        passwordHash,
        encryptSecret(secret)
      );

      const userId = Number(result.lastInsertRowid);

      const setup = await createAuthenticatorSetup(
        email,
        secret
      );

      res.status(201).json({
        message: 'Account created. Set up your authenticator app.',
        userId,
        ...setup,
        requiresTwoFactorSetup: true
      });

    } catch (error) {
      next(error);
    }
  }
);

// --------------------------------------------------
// 9. RESUME TWO-FACTOR SETUP
// --------------------------------------------------

app.post(
  '/api/auth/resume-2fa',
  setup2faLimiter,
  async (req, res, next) => {
    try {
      const parsed = credentialsSchema.safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          error: 'Enter a valid email address and password.'
        });
      }

      const email = parsed.data.email.toLowerCase();

      const user = db.prepare(`
        SELECT
          id,
          email,
          password_hash,
          totp_secret_encrypted,
          two_factor_enabled
        FROM users
        WHERE email = ?
      `).get(email);

      if (!user) {
        return res.status(401).json({
          error: 'Invalid email or password.'
        });
      }

      const passwordMatches = await bcrypt.compare(
        parsed.data.password,
        user.password_hash
      );

      if (!passwordMatches) {
        return res.status(401).json({
          error: 'Invalid email or password.'
        });
      }

      if (user.two_factor_enabled) {
        return res.status(400).json({
          error: 'Two-factor authentication is already enabled. Please sign in normally.'
        });
      }

      let secret;

      if (user.totp_secret_encrypted) {
        // Reuse the existing encrypted secret.
        secret = decryptSecret(
          user.totp_secret_encrypted
        );
      } else {
        // Generate a secret only if none exists.
        secret = generateTotpSecret();

        db.prepare(`
          UPDATE users
          SET
            totp_secret_encrypted = ?,
            updated_at = datetime('now')
          WHERE id = ?
        `).run(
          encryptSecret(secret),
          user.id
        );
      }

      const setup = await createAuthenticatorSetup(
        user.email,
        secret
      );

      res.json({
        message: 'Your account is ready to finish two-factor authentication setup.',
        userId: user.id,
        ...setup,
        requiresTwoFactorSetup: true
      });

    } catch (error) {
      next(error);
    }
  }
);

// --------------------------------------------------
// 10. VERIFY AND ENABLE TWO-FACTOR AUTHENTICATION
// --------------------------------------------------

app.post(
  '/api/auth/setup-2fa',
  setup2faLimiter,
  async (req, res, next) => {
    try {
      const parsed = setupSchema.safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          error: 'Enter your email, password and a valid six-digit code.'
        });
      }

      const email = parsed.data.email.toLowerCase();

      const user = db.prepare(`
        SELECT
          id,
          email,
          password_hash,
          totp_secret_encrypted,
          two_factor_enabled
        FROM users
        WHERE email = ?
      `).get(email);

      if (!user) {
        return res.status(401).json({
          error: 'Invalid email or password.'
        });
      }

      const passwordMatches = await bcrypt.compare(
        parsed.data.password,
        user.password_hash
      );

      if (!passwordMatches) {
        return res.status(401).json({
          error: 'Invalid email or password.'
        });
      }

      if (user.two_factor_enabled) {
        return res.status(400).json({
          error: 'Two-factor authentication is already enabled.'
        });
      }

      if (!user.totp_secret_encrypted) {
        return res.status(400).json({
          error: 'Authenticator setup has not been started. Please try again.'
        });
      }

      const secret = decryptSecret(
        user.totp_secret_encrypted
      );

      if (!verifyTotp(secret, parsed.data.code)) {
        return res.status(400).json({
          error: 'Incorrect authenticator code. Please try again.'
        });
      }

      let recoveryCodes;

      db.exec('BEGIN IMMEDIATE');

      try {
        db.prepare(`
          UPDATE users
          SET
            two_factor_enabled = 1,
            updated_at = datetime('now')
          WHERE id = ?
            AND two_factor_enabled = 0
        `).run(user.id);

        recoveryCodes = createRecoveryCodes(user.id);

        db.exec('COMMIT');

      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }

      createSession(user.id, res);

      res.json({
        message: 'Two-factor authentication enabled successfully.',
        recoveryCodes,
        user: {
          id: user.id,
          email: user.email
        }
      });

    } catch (error) {
      next(error);
    }
  }
);

// --------------------------------------------------
// 11. USER LOGIN
// --------------------------------------------------

app.post(
  '/api/auth/login',
  loginLimiter,
  async (req, res, next) => {
    try {
      const parsed = loginSchema.safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          error: 'Enter a valid email and password.'
        });
      }

      const email = parsed.data.email.toLowerCase();

      const user = db.prepare(`
        SELECT
          id,
          email,
          password_hash,
          totp_secret_encrypted,
          two_factor_enabled
        FROM users
        WHERE email = ?
      `).get(email);

      if (!user) {
        return res.status(401).json({
          error: 'Invalid email or password.'
        });
      }

      const passwordMatches = await bcrypt.compare(
        parsed.data.password,
        user.password_hash
      );

      if (!passwordMatches) {
        return res.status(401).json({
          error: 'Invalid email or password.'
        });
      }

      // An account with incomplete 2FA can now resume setup.
      if (!user.two_factor_enabled) {
        return res.json({
          requiresTwoFactorSetup: true,
          message: 'Your password is correct, but two-factor authentication setup must be completed.'
        });
      }

      if (!parsed.data.code && !parsed.data.recoveryCode) {
        return res.json({
          requiresTwoFactor: true,
          message: 'Enter your authenticator code or recovery code.'
        });
      }

      let verified = false;

      if (parsed.data.code) {
        const secret = decryptSecret(
          user.totp_secret_encrypted
        );

        verified = verifyTotp(
          secret,
          parsed.data.code
        );
      }

      if (parsed.data.recoveryCode) {
        verified = consumeRecoveryCode(
          user.id,
          parsed.data.recoveryCode
        );
      }

      if (!verified) {
        return res.status(401).json({
          error: 'Invalid authenticator or recovery code.'
        });
      }

      const oldToken = req.cookies[SESSION_COOKIE];

      if (oldToken) {
        db.prepare(`
          DELETE FROM sessions
          WHERE token_hash = ?
        `).run(hashToken(oldToken));
      }

      createSession(user.id, res);

      res.json({
        message: 'Signed in successfully.',
        user: {
          id: user.id,
          email: user.email
        }
      });

    } catch (error) {
      next(error);
    }
  }
);

// --------------------------------------------------
// 12. CURRENT USER
// --------------------------------------------------

app.get(
  '/api/auth/me',
  requireAuth,
  (req, res) => {
    res.json({
      user: {
        id: req.user.id,
        email: req.user.email
      }
    });
  }
);

// --------------------------------------------------
// 13. LOGOUT
// --------------------------------------------------

app.post('/api/auth/logout', (req, res) => {
  const token = req.cookies[SESSION_COOKIE];

  if (token) {
    db.prepare(`
      DELETE FROM sessions
      WHERE token_hash = ?
    `).run(hashToken(token));
  }

  clearSessionCookie(res);

  res.json({
    message: 'Signed out successfully.'
  });
});

// --------------------------------------------------
// 14. REGENERATE RECOVERY CODES
// --------------------------------------------------

app.post(
  '/api/auth/recovery-codes',
  requireAuth,
  (req, res) => {
    const parsed = codeSchema.safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: 'Enter a valid authenticator code.'
      });
    }

    const user = db.prepare(`
      SELECT totp_secret_encrypted
      FROM users
      WHERE id = ?
    `).get(req.user.id);

    const secret = decryptSecret(
      user.totp_secret_encrypted
    );

    if (!verifyTotp(secret, parsed.data.code)) {
      return res.status(401).json({
        error: 'Incorrect authenticator code.'
      });
    }

    db.exec('BEGIN IMMEDIATE');

    try {
      db.prepare(`
        DELETE FROM recovery_codes
        WHERE user_id = ?
      `).run(req.user.id);

      const recoveryCodes = createRecoveryCodes(
        req.user.id
      );

      db.exec('COMMIT');

      res.json({
        message: 'New recovery codes generated.',
        recoveryCodes
      });

    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
);

// --------------------------------------------------
// 15. FORGOT PASSWORD
// --------------------------------------------------

app.post(
  '/api/auth/forgot-password',
  forgotPasswordLimiter,
  (req, res) => {
    const parsed = z.object({
      email: z.string().trim().email().max(254)
    }).safeParse(req.body);

    if (!parsed.success) {
      return res.status(400).json({
        error: 'Enter a valid email address.'
      });
    }

    const email = parsed.data.email.toLowerCase();

    const user = db.prepare(`
      SELECT id, email
      FROM users
      WHERE email = ?
    `).get(email);

    if (user) {
      const token = generateToken();

      const expiresAt = new Date(
        Date.now() + 15 * 60 * 1000
      ).toISOString();

      db.prepare(`
        INSERT INTO password_reset_tokens (
          user_id,
          token_hash,
          expires_at
        )
        VALUES (?, ?, ?)
      `).run(
        user.id,
        hashToken(token),
        expiresAt
      );

      console.log(
        `Password reset link for ${user.email}: ` +
        `${APP_BASE_URL}/reset-password?token=${token}`
      );
    }

    res.json({
      message: 'If an account exists, password reset instructions have been generated.'
    });
  }
);

// --------------------------------------------------
// 16. RESET PASSWORD
// --------------------------------------------------

app.post(
  '/api/auth/reset-password',
  resetPasswordLimiter,
  async (req, res, next) => {
    try {
      const parsed = z.object({
        token: z.string().min(32).max(128),
        password: z.string().min(12).max(128)
      }).safeParse(req.body);

      if (!parsed.success) {
        return res.status(400).json({
          error: 'Invalid reset details. Passwords must be at least 12 characters.'
        });
      }

      const tokenHash = hashToken(
        parsed.data.token
      );

      const reset = db.prepare(`
        SELECT id, user_id
        FROM password_reset_tokens
        WHERE token_hash = ?
          AND used_at IS NULL
          AND expires_at > ?
      `).get(
        tokenHash,
        new Date().toISOString()
      );

      if (!reset) {
        return res.status(400).json({
          error: 'This password reset link is invalid or expired.'
        });
      }

      const passwordHash = await bcrypt.hash(
        parsed.data.password,
        12
      );

      db.exec('BEGIN IMMEDIATE');

      try {
        db.prepare(`
          UPDATE users
          SET
            password_hash = ?,
            updated_at = datetime('now')
          WHERE id = ?
        `).run(
          passwordHash,
          reset.user_id
        );

        db.prepare(`
          UPDATE password_reset_tokens
          SET used_at = datetime('now')
          WHERE id = ?
        `).run(reset.id);

        db.prepare(`
          DELETE FROM sessions
          WHERE user_id = ?
        `).run(reset.user_id);

        db.exec('COMMIT');

      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }

      clearSessionCookie(res);

      res.json({
        message: 'Password updated successfully. Please sign in again.'
      });

    } catch (error) {
      next(error);
    }
  }
);

// --------------------------------------------------
// 17. PROTECTED DASHBOARD
// --------------------------------------------------

app.get(
  '/api/dashboard',
  requireAuth,
  (req, res) => {
    res.json({
      message: 'Welcome to your dashboard.',
      user: {
        id: req.user.id,
        email: req.user.email
      }
    });
  }
);

// --------------------------------------------------
// 18. AUTOMATIC CLEANUP
// --------------------------------------------------

setInterval(() => {
  try {
    const now = new Date().toISOString();

    db.prepare(`
      DELETE FROM sessions
      WHERE expires_at <= ?
    `).run(now);

    db.prepare(`
      DELETE FROM password_reset_tokens
      WHERE expires_at <= ?
         OR used_at IS NOT NULL
    `).run(now);

  } catch (error) {
    console.error('Cleanup error:', error);
  }

}, 60 * 60 * 1000).unref();

// --------------------------------------------------
// 19. UNKNOWN API ROUTES
// --------------------------------------------------

app.use('/api', (req, res) => {
  res.status(404).json({
    error: 'API endpoint not found.'
  });
});

// --------------------------------------------------
// 20. CENTRAL ERROR HANDLING
// --------------------------------------------------

app.use((error, req, res, next) => {
  console.error('Server error:', error);

  if (res.headersSent) {
    return next(error);
  }

  res.status(500).json({
    error: 'Something went wrong on the server.'
  });
});

// --------------------------------------------------
// 21. START SERVER
// --------------------------------------------------

app.listen(PORT, () => {
  console.log(`API running at http://localhost:${PORT}`);
});
